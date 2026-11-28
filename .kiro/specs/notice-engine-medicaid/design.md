# Design Document — notice-engine-medicaid

## Overview

This design covers the first deliverable of the Notice to Done Medicaid edition: the `engine/` shared
skeleton and the `apps/medicaid-work/` Cloudflare Pages app. The engine reads a photographed notice,
extracts structured `Facts` from photographed proof documents, runs a deterministic rule pack
implementing P.L. 119-21 §71119 (SSA §1902(xx)), fills the state's official form (Louisiana text-overlay
PDF; Nebraska plain-text declaration), returns per-state submission routes, and generates RFC 5545
calendar reminders. The engine is also exposed as an MCP server with three tools.

The defining architectural decision: the LLM extracts; the rules engine decides. The `Facts` interface is
the sole boundary between extraction and evaluation, and `evaluate()` never calls the AIProvider.

## Architecture

### Monorepo layout (matches steering/structure.md)

```
repo/
├── engine/
│   ├── types.ts               # Shared types: Facts, ClauseResult, Decision, RulePack, ...
│   ├── rules/
│   │   ├── medicaid-ce/       # This feature's rule pack
│   │   │   ├── index.ts       # RulePack export + evaluate()
│   │   │   └── clauses/       # One file per statute clause + co-located tests
│   │   └── snap-abawd/        # Placeholder (out of scope for this spec)
│   ├── extractor/
│   │   ├── ai-provider.ts    # AIProvider interface
│   │   ├── workers-ai.ts      # CloudflareWorkersAIProvider (default impl)
│   │   ├── prompts.ts        # Structured prompt templates
│   │   ├── notice.ts         # explainNotice()
│   │   └── facts.ts          # extractFacts() + response → Facts parsing
│   ├── form/
│   │   ├── index.ts          # fillForm(facts, state): Promise<Uint8Array>
│   │   ├── la.ts             # LA template + coordinate map
│   │   ├── ne.ts             # NE plain-text declaration builder
│   │   └── pdf.ts            # pdf-lib drawing helpers
│   ├── routes/
│   │   ├── index.ts          # getRoutes(stateCode): SubmissionRoute[]
│   │   └── data.ts           # Static per-state route constants
│   └── reminders/
│       └── index.ts          # generateReminders() + ICS serialization
├── apps/
│   └── medicaid-work/
│       ├── public/           # Static HTML/CSS/JS bundle
│       ├── src/              # App code (step flow, Sample_Mode gate, banner)
│       └── functions/
│           └── ai.ts         # The single Pages Function (env.AI binding)
├── mcp/
│   └── index.ts              # MCP server: check_eligibility, explain_notice, fill_form
└── docs/                     # Brief, rules sources, official PDFs
```

Dependency direction (enforced, one-way): `apps/*` and `mcp/` import from `engine/`. `engine/` imports
from nothing else in the repo. No cycles.

### Component and data-flow diagram

```mermaid
flowchart LR
  subgraph Client["apps/medicaid-work (Cloudflare Pages, static)"]
    CAM[Camera / file input<br/>Sample_Mode gate]
    UI[Step flow UI<br/>Step 1-4 + banner]
    DL[Download links<br/>PDF + .ics, client-side only]
  end

  subgraph Fn["functions/ai.ts (single Pages Function)"]
    PROXY[AI proxy<br/>env.AI binding]
  end

  subgraph Engine["engine/"]
    EXT[extractor<br/>explainNotice / extractFacts]
    FACTS[Facts<br/>typed boundary]
    EVAL[evaluate f acts<br/>pure, deterministic]
    DEC[Decision]
    FORM[form/fillForm<br/>pdf-lib, client-side]
    ROUTES[routes/getRoutes]
    REM[reminders/generateReminders]
  end

  subgraph MCP["mcp/"]
    TOOLS[check_eligibility / explain_notice / fill_form]
  end

  CAM -->|"image bytes"| PROXY
  PROXY -->|"model request"| CF[Cloudflare Workers AI]
  CF -->|"text / structured output"| PROXY
  PROXY -->|"parsed response"| EXT
  EXT --> FACTS
  FACTS --> EVAL
  EVAL --> DEC
  DEC --> UI
  FACTS --> FORM
  FORM --> DL
  ROUTES --> UI
  REM --> DL
  TOOLS --> EVAL
  TOOLS --> EXT
  TOOLS --> FORM
```

Key flow: the browser never calls Cloudflare AI directly. The static bundle POSTs the image to
`/ai` (the one Pages Function), which holds the `env.AI` binding and forwards the request. The image
bytes transit exactly one network hop, to our own function. All PDF manipulation happens in the browser
via pdf-lib (WASM), so PDF bytes never leave the device.

### Happy-path data-flow walkthrough

1. **Step 1 — Notice intake.** User photographs the mailed notice (or picks a bundled sample in
   Sample_Mode). The app POSTs the JPEG bytes to `/ai` with `task: "explain"`. The Pages Function calls
   `AIProvider.analyzeImage` with the notice prompt; the model returns a constrained JSON block. The
   Extractor's `parseNoticeResponse` maps it to a `NoticeExplanation` (`request`, `deadlineDate`,
   `caseId`, `state`). The app displays the explanation, the deadline, and `getRoutes(state)`.
2. **Step 2 — Proof intake.** User photographs a pay stub. Same `/ai` endpoint, `task: "facts"`. The
   Extractor's `extractFacts` maps the model's field-level output into a `Facts` object; fields the model
   could not read are `undefined` (never null, never an error).
3. **Step 3 — Evaluation.** The app calls `evaluate(facts)` (pure, synchronous, in-browser). Mandatory
   exceptions run first, then specified exclusions, then qualifying activities. The first EXEMPT
   short-circuits. The app renders the `Decision` with every clause's plain-language reason and statute
   citation, under the persistent "Not an official decision" banner, alongside the submission routes.
4. **Step 4 — Form download.** The app calls `fillForm(facts, "LA" | "NE")` with the LA form PDF fetched
   once from the static bundle. pdf-lib overlays the facts at mapped coordinates. The filled PDF and the
   two `.ics` reminders (`generateReminders`) are offered via `URL.createObjectURL` + `<a download>`.
   Nothing is transmitted anywhere.

## Components and Interfaces

All interfaces live in `engine/types.ts` (shared) or their module files. TypeScript strict mode; no
`any` anywhere; every `Facts` field is a concrete type or `undefined`.

### AIProvider adapter

```ts
// engine/extractor/ai-provider.ts

/** Result of one model call: raw text plus a best-effort parsed JSON block. */
export interface AIMessagePart { type: "text"; text: string }

export interface AIImageRequest {
  /** Base64-encoded image bytes (JPEG/PNG). */
  imageBase64: string;
  /** Fully-rendered prompt, produced by engine/extractor/prompts.ts. */
  prompt: string;
  /** Optional max output tokens; provider applies its own default. */
  maxTokens?: number;
}

export interface AIProvider {
  /**
   * Analyze an image with a text prompt and return the model's text output.
   * Implementations MUST NOT parse, validate, or reinterpret the model's
   * answer — they return raw text. Parsing is the Extractor's job.
   */
  analyzeImage(req: AIImageRequest): Promise<string>;

  /**
   * Ask the model to extract structured fields from a document image.
   * Returns the raw text; the Extractor parses it into Facts. The provider
   * never returns a Decision and never sets Facts fields itself.
   */
  extractFacts(req: AIImageRequest): Promise<string>;
}

// engine/extractor/workers-ai.ts

export class CloudflareWorkersAIProvider implements AIProvider {
  constructor(
    /** The Cloudflare binding handle, injected by functions/ai.ts. */
    private readonly ai: { run(model: string, input: unknown): Promise<unknown> },
    /** Model id, e.g. "@cf/meta/llama-3.2-11b-vision-instruct" — set via dashboard env, not source. */
    private readonly model: string
  ) {}

  async analyzeImage(req: AIImageRequest): Promise<string> { /* env.AI.run, return .response text */ }
  async extractFacts(req: AIImageRequest): Promise<string>  { /* same transport, facts prompt */ }
}
```

The constructor takes the binding handle, so the class itself contains no credentials; the model id is
passed in from a Pages Function environment variable. Swapping models or vendors means editing
`workers-ai.ts` (or adding one file implementing `AIProvider`) — Extractor and rule code are untouched.
This satisfies Requirement 2.4.

### Extractor

```ts
// engine/extractor/notice.ts

export interface NoticeExplanation {
  /** Plain-language statement of what the agency is asking for (≤ 20 words/sentence, 6th-grade). */
  request: string;
  /** ISO 8601 date string or null. */
  deadlineDate: string | null;
  /** Case ID from the notice or null. */
  caseId: string | null;
  /** Two-letter state code or null. */
  state: string | null;
  /** How to respond, in plain language. */
  howToRespond: string;
  /** Raw OCR/extraction text for the record. */
  rawText: string;
}

export async function explainNotice(
  image: { base64: string; mimeType: string },
  provider: AIProvider
): Promise<NoticeExplanation>;

/** Maps a model's JSON answer to a NoticeExplanation; never throws — missing fields become null. */
export function parseNoticeResponse(raw: string): NoticeExplanation;

// engine/extractor/facts.ts

export async function extractFacts(
  image: { base64: string; mimeType: string },
  provider: AIProvider
): Promise<Facts>;

/** Maps a model's field-level JSON answer to a Facts object. Missing fields are undefined, never null. */
export function parseFactsResponse(raw: string): Facts;
```

`extractFacts` accepts the proof types listed in Requirement 2.2 (pay stub, school schedule, volunteer
letter, employer letter, work program record, drug/alcohol treatment record). The facts prompt (in
`prompts.ts`) lists every `Facts` field with a one-line description and instructs the model to answer
`null` for any field it cannot read from the image. `parseFactsResponse` converts `null`/absent to
`undefined` and drops malformed values. The Extractor never produces a verdict; it never sets any
`ClauseResult` and the word "MEETS/EXEMPT" does not appear in any prompt (Requirement 9.5).

Prompt structure (both tasks): a fixed system preamble stating the reading-level constraint, a JSON
schema of the expected output, and the image. Responses are parsed with a lenient JSON extractor
(strip code fences, find the first balanced JSON object) followed by per-field coercion. No model
output is ever `eval`'d or fed to `evaluate()` as anything other than `Facts`.

### Rule pack

```ts
// engine/types.ts

export interface Facts {
  // Qualifying activities (SSA §1902(xx)(2)(A))
  workHoursThisMonth?: number;
  communityServiceHoursThisMonth?: number;
  workProgramHoursThisMonth?: number;
  educationEnrolledHalfTime?: boolean;
  combinedQualifyingHoursThisMonth?: number;
  monthlyIncome?: number;                    // (vi): >= 580 = 80h × $7.25
  isSeasonalWorker?: boolean;
  sixMonthAverageMonthlyIncome?: number;     // (vii): >= 580

  // Specified excluded individuals (SSA §1902(xx)(3))
  isFormerFosterYouth?: boolean;
  isAmericanIndianOrAlaskaNative?: boolean;
  isCaretakerOfChildUnder14?: boolean;       // dependent child age 13 or under
  dependentChildAge?: number;
  isCaretakerOfDisabledIndividual?: boolean;
  isVeteranWithTotalDisabilityRating?: boolean;
  isMedicallyFragile?: boolean;              // incl. disabling mental disorder, SUD, ADL impairment
  isCompliantWithTANFWorkRequirements?: boolean;
  isMemberOfSNAPHousehold?: boolean;
  isExemptFromSNAPWorkRequirement?: boolean;
  isInDrugAlcoholTreatment?: boolean;
  isInmateOfPublicInstitution?: boolean;
  isPregnant?: boolean;
  isInPostpartumPeriod?: boolean;

  // Mandatory exceptions (SSA §1902(xx)(1))
  ageYears?: number;                         // < 19 → exempt
  entitledToMedicarePartA?: boolean;
  enrolledInMedicarePartB?: boolean;
  isMandatoryCategoricallyNeedy?: boolean;
  wasInmateInPriorThreeMonths?: boolean;

  // Optional short-term hardship (SSA §1902(xx)(4)) — state option
  isInInpatientOrNursingCare?: boolean;
  hardshipExemptionRequested?: boolean;
  countyHasDisasterDeclarationOrHighUnemployment?: boolean;
  isOnExtendedMedicalTravel?: boolean;

  // Verification period (SSA §1902(xx)(5))
  verificationType?: "application" | "renewal";
  consecutiveVerificationMonthsRequired?: number; // > 3 at application → NEEDS_MORE (state error)
  renewalMonthsProvided?: number;                 // >= 1 → accepted, non-consecutive ok
  stateHasDictatedSpecificMonths?: boolean;        // true → NEEDS_MORE (state may not dictate)
}

export type ClauseStatus = "MEETS" | "EXEMPT" | "NEEDS_MORE";

export interface ClauseResult {
  status: ClauseStatus;
  /** Plain-language reason at ≤ 6th-grade reading level. */
  reason: string;
  /** Exact citation; MUST equal the clause's exported SOURCE constant. */
  source: string;
}

export interface Decision {
  status: ClauseStatus;
  /** Supporting clause results in evaluation order (all evaluated clauses, or the short-circuit chain). */
  reasons: ClauseResult[];
  /** ISO 8601 timestamp of evaluation. */
  evaluatedAt: string;
}

export interface RulePack {
  id: string;          // "medicaid-ce"
  name: string;        // "Medicaid Community Engagement"
  version: string;     // semver
  description: string;
  /** Clauses as data: ordered array of clause descriptors. */
  clauses: RuleClause[];
  evaluate(facts: Facts): Decision;
}

export interface RuleClause {
  id: string;                    // e.g. "work-hours"
  /** Evaluation group; determines ordering. */
  group: "mandatory-exception" | "specified-exclusion" | "qualifying-activity" | "verification-period" | "hardship";
  source: string;                // exact statute citation
  check(facts: Facts): ClauseResult;
}
```

### Rule pack evaluation order

`engine/rules/medicaid-ce/index.ts` assembles the pack:

1. **Mandatory exceptions first** (SSA §1902(xx)(1)): `age-under-19`, `medicare`, `categorically-needy`,
   `prior-inmate`.
2. **Specified excluded individuals** (SSA §1902(xx)(3)): `foster-youth`, `aian`, `caretaker`,
   `veteran-total-disability`, `medically-fragile`, `tanf-snap`, `drug-treatment`, `public-inmate`,
   `pregnant-postpartum`.
3. **Qualifying activities A–G** (SSA §1902(xx)(2)(A)): `work-hours`, `community-service`,
   `work-program`, `education-half-time`, `combined-hours`, `income-580`, `seasonal-income`.
4. **Hardship** (SSA §1902(xx)(4)) and **verification period** checks (SSA §1902(xx)(5)).

`evaluate(facts)` logic (pure, synchronous, no I/O, no `Date.now()` in clause code — `evaluatedAt` is
the single permitted timestamp, produced by an injected clock parameter for testability):

```ts
export function evaluate(facts: Facts, now: () => string = defaultIsoNow): Decision {
  const results: ClauseResult[] = [];
  // Pass 1: mandatory exceptions — first EXEMPT wins and short-circuits everything.
  for (const c of clausesOf("mandatory-exception")) {
    const r = c.check(facts); results.push(r);
    if (r.status === "EXEMPT") return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
  }
  // Pass 2: specified exclusions — first EXEMPT short-circuits qualifying activities.
  for (const c of clausesOf("specified-exclusion")) {
    const r = c.check(facts); results.push(r);
    if (r.status === "EXEMPT") return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
  }
  // Pass 3: qualifying activities — any MEETS ⇒ MEETS (keep scanning to collect all met clauses).
  let meets = false;
  for (const c of clausesOf("qualifying-activity")) {
    const r = c.check(facts); results.push(r);
    if (r.status === "MEETS") meets = true;
  }
  if (meets) return { status: "MEETS", reasons: results, evaluatedAt: now() };
  // Pass 4: hardship and verification-period checks can only downgrade or flag NEEDS_MORE.
  for (const c of clausesOf("hardship", "verification-period")) {
    const r = c.check(facts); results.push(r);
    if (r.status === "EXEMPT") return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
  }
  return { status: "NEEDS_MORE", reasons: results, evaluatedAt: now() };
}
```

Notes on ordering semantics:
- A mandatory-exception EXEMPT (e.g. `ageYears < 19`) is returned even if the person also works 80
  hours — the most protective result wins (Requirement 3.27).
- `isInmateOfPublicInstitution` is an exclusion (§xx(3)(H)); `wasInmateInPriorThreeMonths` is a
  mandatory exception (§xx(1)(D)). They are separate clauses with separate citations.
- Verification-period clauses (3.24–3.26) return `NEEDS_MORE` with reasons that explain the state-level
  error (state may require at most 3 consecutive months at application; may not dictate renewal months);
  these run last so a person who both qualifies and faces an over-long verification demand is still
  MEETS (the qualifying result is more protective for the enrollee's current month) — but the reason
  text flags the issue for the user.

Each clause file exports `SOURCE` and `check` exactly as `rules-authoring.md` prescribes, with a
co-located `.test.ts` containing branch unit tests plus the property tests. Example clause shape is
already fixed by the steering guide (see `work-hours.ts` template).

### Form filler

```ts
// engine/form/index.ts

export type FormState = "LA" | "NE";

/** Field coordinate on a PDF page. Units: pdf-lib points, origin bottom-left. */
export interface FieldCoordinate {
  page: number;        // 0-based page index
  x: number;
  y: number;
  size: number;       // font size in points
  maxWidth?: number;  // optional clipping width for long strings
}

export type CoordinateMap = { [fieldId: string]: FieldCoordinate };

export async function fillForm(facts: Facts, state: FormState): Promise<Uint8Array>;
```

**Louisiana strategy (text overlay, not AcroForm).** The official LA form
(`docs/sources/la-verification-form.pdf`, issued 2026-11-04) has no fillable fields, so the filler
loads it with `PDFDocument.load`, then `page.drawText(value, { x, y, size })` at a per-section
coordinate map. The map is a static constant in `engine/form/la.ts`, derived by measuring the form
layout (letter pages, 10 pages; sections per `docs/sources/la.txt`):

- **Member info (p. 3):** `memberName`, `ssn`, `dob`, `caseId`.
- **Section A — Working (p. 4):** `employerName`, `employerAddress`, `employerPhone`, `hourlyRate`,
  `payFrequency` (checkbox x-positions for Weekly/Bi-weekly/…), `seasonal` (Yes/No), monthly hours
  `janHours`…`decHours`.
- **Section B — Education (p. 5):** `schoolName`, `schoolAddress`, enrollment status checkboxes,
  enrolled-months checkboxes.
- **Section C — Work program (p. 6):** `programName`, `programAddress`, monthly hours, months.
- **Section D — Volunteering (p. 7):** `orgName`, `orgAddress`, monthly hours.
- **Section E — Caretaker (p. 8):** `memberNamePrint`, `caretakerType` checkboxes, `caredForName`,
  condition checkboxes.
- **Section F — Medically frail (p. 9):** `memberNamePrint`, condition checkboxes, duration.
- **Section G — Signature (p. 10):** `memberSignatureName`, `caseIdAgain`, `date`.

Checkbox rendering: draw an "X" (or a filled 8 pt square) at the box's coordinate. Coordinates are
derived once during development by inspecting the PDF in a viewer and stored in the map; they are
data, not computed at runtime.

**Nebraska strategy (plain-text declaration).** NE uses a notice-plus-declaration model, so
`engine/form/ne.ts` generates a new one-page PDF with pdf-lib: standard font, a header, the enrollee
name, case ID, the qualifying activity (from the MEETS clause's reason), and the declaration date.
`fillForm(facts, "NE")` returns that generated document's bytes.

**Undefined fields:** every overlay call checks the field first; `undefined` ⇒ skip the draw call
entirely, leaving the form blank (Requirement 4.6). No placeholder text, no throw.

The LA form PDF is bundled in the app's static assets and fetched by the client; `fillForm` accepts
either a `Uint8Array` of the template (overload `fillForm(facts, state, templateBytes?)`) so the
engine stays free of file I/O while the app supplies the bytes it fetched.

### Routes module

```ts
// engine/routes/index.ts

export interface SubmissionRoute {
  method: "online" | "email" | "fax" | "mail" | "in-person" | "phone" | "qr";
  label: string;       // plain-language display string
  detail: string | null; // address, URL, or phone number
  url?: string;
  icon: string;       // icon identifier for the UI
}

export function getRoutes(stateCode: string): SubmissionRoute[];
```

Static constants in `engine/routes/data.ts`:

- **LA (5 routes):** online (mymedicaid.la.gov), email (MyMedicaid@la.gov), fax (1-877-523-5298 →
  1-877-523-2987 per rules-source.md), mail (P.O. Box 91283, Baton Rouge LA 70821-9278), in-person
  (ldh.la.gov office directory).
- **NE (4 routes):** QR/iServe online, mail, phone, local office.

Unknown state codes return an empty array (the UI then falls back to a state picker). No I/O, no
runtime fetching — pure data (Requirement 5.5).

### Reminders module

```ts
// engine/reminders/index.ts

export interface ICSReminder {
  uid: string;         // stable, e.g. `<deadline-<caseId>@notice-to-done>` — derived from input only
  summary: string;     // "Medicaid verification deadline — respond by [date]" / "Medicaid renewal due — [date]"
  dtstart: string;     // ISO 8601 with UTC (converted to ICS UTC format on serialization)
  dtend: string;
  description: string;
}

/** Pure: no Date.now(), no Math.random(). Same input always yields the same output. */
export function generateReminders(
  deadline: Date,
  renewalDate: Date
): ICSReminder[];

export function serializeICS(reminder: ICSReminder): string; // RFC 5545 VEVENT
export function toICSFile(reminders: ICSReminder[]): string; // full VCALENDAR text
```

`generateReminders` produces exactly two events: the deadline event and the renewal event (6 calendar
months after the deadline, computed by month arithmetic on the input date, not on a clock). UID is
derived deterministically from the deadline and renewal dates (e.g.
`deadline-2027-03-15@notice-to-done.invalid`) so the function stays pure. Serialization folds long
description lines at 75 octets per RFC 5545 and escapes commas/semicolons in text values. All dates
serialize as `DTSTART;VALUE=DATE:YYYYMMDD` (all-day events), which avoids timezone pitfalls and
keeps `DTEND` well-defined (next day).

### MCP server

```ts
// mcp/index.ts (StdioServerTransport; built with @modelcontextprotocol/sdk)

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { registerTools } from "./tools.js";
import { evaluate } from "../engine/rules/medicaid-ce/index.js";
import { explainNotice } from "../engine/extractor/notice.js";
import { fillForm } from "../engine/form/index.js";

server.setRequestHandler(ListToolsRequestSchema, /* check_eligibility, explain_notice, fill_form */);
```

Tools:

1. **`check_eligibility`** — input: a Facts-shaped JSON object (validated field-by-field: unknown
   keys dropped, wrong-typed fields coerced or rejected per the `Facts` schema). Calls
   `evaluate(facts)`; returns the full `Decision` (status, reasons with each clause's status, reason,
   source, and `evaluatedAt`).
2. **`explain_notice`** — input: `{ imageBase64: string }`. Constructs the AIProvider (the MCP host
   supplies a Workers AI-compatible endpoint via environment, never a committed key), calls
   `explainNotice`, returns the `NoticeExplanation` as JSON.
3. **`fill_form`** — input: `{ facts: Facts, state: "LA" | "NE" }`. Calls `fillForm`, returns
   `{ pdfBase64: string }`.

Argument validation (Requirement 7.6): every tool validates its input against the `Facts` schema
before dispatch. Failures return `isError: true` results with a descriptive message
(`"facts.ageYears must be a number when provided"`), never an uncaught throw. The server imports
exclusively from `engine/` and contains no Pages bindings or UI code (Requirement 7.5).

### Cloudflare Pages app

```ts
// apps/medicaid-work/functions/ai.ts  — the ONE Pages Function

interface Env { AI: WorkersAi }

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { task, imageBase64, mimeType } = await context.request.json();
  const provider = new CloudflareWorkersAIProvider(
    context.env.AI,
    context.env.MODEL_ID   // set in dashboard, never in source
  );
  // task === "explain" → provider.analyzeImage(noticePrompt)
  // task === "facts"   → provider.extractFacts(factsPrompt)
  // Response: { text } — the app-side Extractor parses it.
};
```

The static bundle is a plain HTML/CSS/JS (or Preact, kept under the size budget) single-page flow:

- **Step 1 — Notice intake.** Camera capture (`<input type="file" accept="image/*" capture="environment">`).
  In Sample_Mode the input is replaced by a sample-document picker; the warning
  "Do not upload real documents" renders adjacent to the control, and drag-drop/paste handlers reject
  non-sample payloads.
- **Step 2 — Proof intake.** Same gate; optional manual field entry as a fallback so a user without a
  readable proof image can still reach a decision.
- **Step 3 — Results.** The Decision, clause-by-clause reasons with statute citations, the
  "Not an official decision" banner (fixed to the viewport top, visible without scrolling at ≥ 320 px),
  submission routes, and .ics download buttons.
- **Step 4 — Form download.** Filled PDF preview and download; a beforeunload/SPA-route warning if
  the user leaves without downloading (Requirement 9.7).

### Safety architecture

- **Sample_Mode gate.** A single runtime flag (`window.__SAMPLE_MODE__`, injected at build time for
  the demo deployment) checked in one shared `gateFileInput()` helper used by both intake steps. Every
  path into file selection (picker, drag-drop, paste) goes through it, so the gate cannot be bypassed
  by input method (Requirement 9.3).
- **LLM never decides.** The only type that crosses from extractor to evaluator is `Facts`. `evaluate`
  is synchronous and has no provider parameter, so it cannot call the AIProvider even by mistake;
  a unit test asserts the provider mock is never invoked during `evaluate`.
- **PDF bytes stay client-side.** `fillForm` runs in the browser (pdf-lib). The only network calls
  the app ever makes are to `/ai` (its own Pages Function) and to fetch its own static assets
  (including the bundled LA form PDF). CSP:

```
Content-Security-Policy:
  default-src 'self';
  img-src 'self' blob: data:;
  script-src 'self';
  connect-src 'self';
  style-src 'self';
  object-src 'none';
  frame-ancestors 'none'
```

  `connect-src 'self'` means even a future bug could not exfiltrate the PDF or image bytes to a
  third-party origin without being blocked at the browser level.
- **No secrets.** Model id and any credentials live in Cloudflare dashboard environment variables,
  read by `functions/ai.ts` at request time. CI includes a scan (grep for key patterns) that fails
  the build on committed secrets.

## Data Models

The primary data model is the `Facts` interface (above) plus the four output shapes:
`NoticeExplanation`, `Decision`/`ClauseResult`, `SubmissionRoute`, and `ICSReminder`. Persistence is
deliberately absent: no accounts, no server-side storage, no cookies beyond the current page session.
A single in-memory session object in the app holds `{ explanation?, facts?, decision?, state }` and
is discarded on navigation — the "not saved" warning (9.7) covers this explicitly.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a
system — essentially, a formal statement about what the system should do. Properties serve as the
bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This feature is well suited to property-based testing: the rule pack, reminder generator, and
response parsers are pure functions over large input spaces.

### Property 1: No clause ever throws

*For any* generated `Facts` input (arbitrary combinations of defined, `undefined`, and out-of-range
fields), every clause `check()` function in `engine/rules/medicaid-ce/clauses/` returns a well-formed
`ClauseResult` without throwing, and every `ClauseResult` has a `status` in
`{ MEETS, EXEMPT, NEEDS_MORE }` and a non-empty `reason`.

**Validates: Requirements 8.1, 3.28**

### Property 2: Every result cites its source

*For any* generated `Facts` input, every `ClauseResult` returned by every clause has a `source`
string that is non-empty and exactly equals that clause's exported `SOURCE` constant. Likewise,
the `Decision.reasons` array contains at least one `ClauseResult`, and every entry's `source`
matches its clause's `SOURCE`.

**Validates: Requirements 8.2, 3.30**

### Property 3: Any single qualifying activity at threshold ⇒ MEETS

*For any* `Facts` where exactly one qualifying activity field is set at or above its threshold
(80 hours for work/community-service/work-program/combined; `educationEnrolledHalfTime = true`;
`monthlyIncome >= 580`; seasonal with `sixMonthAverageMonthlyIncome >= 580`) and every other
qualifying field and every exclusion/exception flag is `undefined`/`false` and `ageYears` is ≥ 19
and < 65, `evaluate()` returns `status: "MEETS"`.

**Validates: Requirements 8.4, 3.1–3.7**

### Property 4: FormFiller never throws on partial facts

*For any* generated `Facts` (including all-`undefined`), `fillForm(facts, s)` for `s ∈ { "LA", "NE" }`
resolves to a non-empty `Uint8Array` without throwing, and for every `undefined` field the
corresponding overlay was skipped (leaving that area blank).

**Validates: Requirements 4.6, 4.1, 4.3**

### Property 5: Any mandatory exception ⇒ EXEMPT (ordering)

*For any* `Facts` where at least one mandatory-exception condition holds (`ageYears < 19`,
`entitledToMedicarePartA`, `enrolledInMedicarePartB`, `isMandatoryCategoricallyNeedy`,
`wasInmateInPriorThreeMonths`), `evaluate()` returns `status: "EXEMPT"` — even when qualifying
fields also meet thresholds (e.g. `workHoursThisMonth = 200`) and even when exclusion flags are set.
This subsumes the ordering requirement: the most protective result always wins.

**Validates: Requirements 8.5, 3.17–3.20, 3.27**

### Property 6: Monotonicity on combined hours

*For any* `Facts` A and any positive delta d, if B = A with
`combinedQualifyingHoursThisMonth = (A.combinedQualifyingHoursThisMonth ?? 0) + d` and all other
fields identical, then `evaluate(B).status` is not worse than `evaluate(A).status`, where
EXEMPT > MEETS > NEEDS_MORE. More hours never makes the result worse.

**Validates: Requirements 8.3**

### Property 7: Reminder generator is pure and RFC 5545 complete

*For any* valid ISO 8601 deadline D: `generateReminders(D, renewal(D))` returns exactly two
`ICSReminder` objects; the renewal `dtstart` equals D + 6 calendar months; every reminder
serializes (via `serializeICS`) to a string containing `BEGIN:VEVENT`, `DTSTART`, `DTEND`,
`SUMMARY`, `DESCRIPTION`, `UID`, and `END:VEVENT`; and calling `generateReminders` twice with the
same inputs returns deeply identical results (no `Date.now()` dependence).

**Validates: Requirements 6.1–6.3, 6.7**

### Property 8: Notice parsing always yields a complete shape

*For any* model output string (valid JSON, fenced JSON, or garbage), `parseNoticeResponse` returns a
`NoticeExplanation` object in which `request`, `deadlineDate`, `caseId`, `state`, `howToRespond`,
and `rawText` are all present (nullable, never `undefined` keys, never a throw).

**Validates: Requirements 1.7, 1.6**

### Property 9: Facts parsing uses undefined, never null

*For any* model output object with arbitrary subsets of `Facts` fields (including values `null`,
wrong-typed, or absent), `parseFactsResponse` returns a `Facts` object in which every present field
has the correct concrete type and every absent field is `undefined` (no `null` values, no
`TypeError`).

**Validates: Requirements 2.3, 2.7**

## Error Handling

| Failure | Handling |
|---|---|
| AIProvider network/timeout error | `explainNotice`/`extractFacts` throw a typed `ExtractionError`; the app catches it and shows a plain-language retry message with retake/choose-again options (Req 1.6). |
| Model returns unparseable text | `parseNoticeResponse`/`parseFactsResponse` return all-null/undefined fields rather than throwing; downstream, the UI shows "We could not read the document" and offers retake. |
| Missing Facts field at clause time | Clause returns `NEEDS_MORE` with a reason naming the missing evidence (Req 3.28). |
| Unknown state code in routes | Returns `[]`; UI shows a state picker fallback. |
| Unsupported state in `fillForm` | Throws a typed `UnsupportedFormStateError` (only LA/NE are in scope); the app pre-filters state choice, so this is a developer-facing guard. |
| MCP argument validation failure | Structured MCP error result with a descriptive message (Req 7.6). |
| User leaves results without download | SPA route guard + `beforeunload` warning (Req 9.7). |

All error paths produce user-visible plain language at the same 6th-grade target; internal error types
are typed (`ExtractionError`, `UnsupportedFormStateError` extends `Error`), never stringly-typed.

## Testing Strategy

**Runner and libraries.** Vitest (`vitest --run`) as the sole runner; fast-check for all property
tests. Both are dev-only dependencies. No other test framework is introduced (Req 8.6–8.7).

**Test placement.** Every clause file in `engine/rules/medicaid-ce/clauses/` has a co-located
`<clause-id>.test.ts` with (a) one unit test per reachable branch and (b) at least one property
test, exactly as `rules-authoring.md` requires. Shared fast-check arbitraries live in
`engine/rules/medicaid-ce/arbitraries.ts`.

**Facts arbitraries (fast-check).** A composed `fc.record` with `fc.option` per field, generating
the full Facts space:

```ts
const hoursArb = fc.option(fc.integer({ min: 0, max: 744 }), { nil: undefined });
const moneyArb = fc.option(fc.integer({ min: 0, max: 100_000 }), { nil: undefined });
const boolArb  = fc.option(fc.boolean(), { nil: undefined });

export const factsArbitrary: fc.Arbitrary<Facts> = fc.record({
  workHoursThisMonth: hoursArb,
  communityServiceHoursThisMonth: hoursArb,
  workProgramHoursThisMonth: hoursArb,
  educationEnrolledHalfTime: boolArb,
  combinedQualifyingHoursThisMonth: hoursArb,
  monthlyIncome: moneyArb,
  isSeasonalWorker: boolArb,
  sixMonthAverageMonthlyIncome: moneyArb,
  isFormerFosterYouth: boolArb,
  // ... every remaining Facts field, one option per field
  ageYears: fc.option(fc.integer({ min: 0, max: 120 }), { nil: undefined }),
  verificationType: fc.option(fc.constantFrom("application", "renewal"), { nil: undefined }),
  // ...
});
```

Plus focused generators: `qualifyingFactsSingleFlag` (one activity at threshold, rest undefined,
no exceptions), `mandatoryExceptionFacts` (one exception flag true, rest undefined), and
`monotonePairArbitrary` (facts + positive delta).

**Property tests and mapping.** Each design property is implemented as exactly one property-based
test, minimum 100 iterations (`fc.assert(prop, { numRuns: 100 })`), each tagged
`// Feature: notice-engine-medicaid, Property {n}: {text}`:

| # | Property | Test location | Min runs |
|---|---|---|---|
| 1 | No clause ever throws | `engine/rules/medicaid-ce/clauses/*.test.ts` (all clause tests import the shared runner) + `engine/rules/medicaid-ce/index.test.ts` | 100 |
| 2 | Source citation invariant | same co-located clause tests; each asserts `result.source === SOURCE` | 100 |
| 3 | Single qualifying activity ⇒ MEETS | `engine/rules/medicaid-ce/index.test.ts` | 100 |
| 4 | FormFiller no-throw on partial facts | `engine/form/form.test.ts` (LA template bytes fixture) | 100 |
| 5 | Mandatory exception ⇒ EXEMPT | `engine/rules/medicaid-ce/index.test.ts` | 100 |
| 6 | Monotonicity on hours | `engine/rules/medicaid-ce/index.test.ts` | 100 |
| 7 | Reminders pure + RFC 5545 complete | `engine/reminders/reminders.test.ts` | 100 |
| 8 | Notice parsing complete shape | `engine/extractor/notice.test.ts` (model-output string arbitrary) | 100 |
| 9 | Facts parsing uses undefined | `engine/extractor/facts.test.ts` (partial-response arbitrary) | 100 |

**Unit tests (example-based) cover the rest:**

- Each clause's MEETS/EXEMPT/NEEDS_MORE branches with concrete values (per `rules-authoring.md`).
- Routes: LA returns 5 routes with the exact addresses; NE returns 4 (Req 5.1–5.3).
- Reminders: exact SUMMARY strings (Req 6.4–6.5).
- MCP tools: valid-call examples with mocked provider; invalid-argument structured-error examples.
- Form filler: LA sections populated from a full `Facts` fixture; blank-field behavior.
- Engine purity: an `evaluate` test with a spy provider asserting zero provider calls (Req 9.5).

**Integration/smoke checks (not PBT):**

- `functions/ai.ts` wiring (mock `env.AI`).
- Build-time bundle-size gate: `wrangler pages deploy --dry-run` output checked against the
  < 100 kB gzipped budget (Req 9.8); fails CI if exceeded.
- Secret scan on the repo (Req 9.6).
- App-level tests for Sample_Mode gating and banner presence are example-based UI tests (Req 1.1–1.2,
  9.2–9.3).

**What is deliberately not PBT:** UI rendering adjacency, reading-level of LLM output, network
routing, bundle size, and secret absence — all verified by example tests, scans, or build gates as
listed above.
