# Implementation Plan: notice-engine-medicaid

## Overview

Build the Notice to Done — Medicaid Edition engine and app in a strict bottom-up order. The first
milestone (Tasks 1–9) produces a fully runnable end-to-end slice in one day: shared types → one rule
clause → evaluate() → stub form filler → routes → reminders → Pages Function → minimal HTML UI. All
subsequent milestones add breadth (remaining clauses, extractor, full form filler, MCP server, app
polish, safety/compliance, property-based tests) without breaking the working slice. `vitest --run`
must pass after every task.

---

## Tasks

### Milestone 1 — Minimal end-to-end slice

- [x] 1. Set up monorepo workspace, tooling, and shared types
  - Create the directory skeleton: `engine/`, `engine/rules/medicaid-ce/clauses/`, `engine/extractor/`,
    `engine/form/`, `engine/routes/`, `engine/reminders/`, `apps/medicaid-work/src/`,
    `apps/medicaid-work/functions/`, `apps/medicaid-work/public/`, `mcp/`
  - Add root `package.json` with workspaces pointing to `engine`, `apps/medicaid-work`, `mcp`
  - Add `tsconfig.json` files (strict mode, no `any`) for each workspace package
  - Add `vitest.config.ts` at the repo root covering all `*.test.ts` files
  - Write `engine/types.ts` exporting `Facts`, `ClauseResult`, `ClauseStatus`, `Decision`, `RulePack`,
    `RuleClause` exactly as specified in the design (all `Facts` fields typed with concrete types or
    `undefined`, no `any`)
  - _Requirements: 2.7, 3.29, 8.6_

- [x] 2. Implement the `work-hours` clause and its unit tests
  - Create `engine/rules/medicaid-ce/clauses/work-hours.ts` exporting `SOURCE` and `check(facts)`
  - `SOURCE` = `"SSA §1902(xx)(2)(A)(i)"`; pure function, never throws, returns all three statuses
  - Create co-located `engine/rules/medicaid-ce/clauses/work-hours.test.ts` with unit tests for
    `workHoursThisMonth >= 80` → MEETS, `< 80` → NEEDS_MORE, and `undefined` → NEEDS_MORE
  - _Requirements: 3.1, 3.28, 3.30_

- [x] 3. Implement `evaluate()` and the `medicaid-ce` rule pack assembler (single-clause scaffold)
  - Create `engine/rules/medicaid-ce/index.ts` exporting `RulePack` metadata and `evaluate(facts, now?)`
  - Wire only the `work-hours` clause at this stage; all four evaluation passes are present but only
    `qualifying-activity` has an entry
  - `evaluate()` must accept an injected `now: () => string` clock parameter defaulting to
    `() => new Date().toISOString()` for testability
  - Write `engine/rules/medicaid-ce/index.test.ts` with a smoke test: `evaluate({ workHoursThisMonth: 80 }).status === "MEETS"`
  - _Requirements: 3.27, 3.28, 3.29, 3.30_

- [x] 4. Implement the `fillForm()` stub returning an empty PDF for LA and NE
  - Create `engine/form/index.ts` exporting `fillForm(facts, state, templateBytes?)` returning
    `Promise<Uint8Array>`; install `pdf-lib` as a dependency
  - For this stub: load the template bytes if provided, otherwise create a new 1-page `PDFDocument`,
    and return `save()` bytes without drawing any fields yet
  - Create `engine/form/la.ts` as an empty coordinate map stub (`export const LA_COORDINATE_MAP = {}`)
  - Create `engine/form/ne.ts` as a stub returning a blank new pdf-lib document
  - Write `engine/form/form.test.ts` asserting that `fillForm({}, "LA")` resolves to a non-empty
    `Uint8Array` without throwing
  - _Requirements: 4.1, 4.5, 4.6_

- [x] 5. Implement `getRoutes()` for Louisiana (static data module)
  - Create `engine/routes/data.ts` with the full LA route array: online (mymedicaid.la.gov),
    email (MyMedicaid@la.gov), fax (1-877-523-2987), mail (P.O. Box 91283 Baton Rouge LA 70821-9278),
    in-person; each entry typed as `SubmissionRoute` with `method`, `label`, `detail`, and `icon`
  - Create `engine/routes/index.ts` exporting `getRoutes(stateCode: string): SubmissionRoute[]`;
    unknown codes return `[]`
  - Add `SubmissionRoute` interface to `engine/types.ts`
  - Write a unit test in `engine/routes/routes.test.ts` asserting that `getRoutes("LA")` returns
    exactly 5 routes with the correct method values
  - _Requirements: 5.1, 5.3, 5.5_

- [x] 6. Implement `generateReminders()` and ICS serialization (pure, two events)
  - Create `engine/reminders/index.ts` exporting `generateReminders(deadline, renewalDate)`,
    `serializeICS(reminder)`, and `toICSFile(reminders)`
  - `generateReminders` accepts two `Date` arguments; produces exactly two `ICSReminder` objects with
    UIDs derived deterministically from the dates; no `Date.now()` call inside the function
  - `serializeICS` must produce a string containing `BEGIN:VEVENT`, `DTSTART`, `DTEND`, `SUMMARY`,
    `DESCRIPTION`, `UID`, and `END:VEVENT`; dates as `DTSTART;VALUE=DATE:YYYYMMDD`; lines folded at
    75 octets per RFC 5545
  - Add `ICSReminder` interface to `engine/types.ts`
  - Write `engine/reminders/reminders.test.ts` asserting SUMMARY strings match Requirements 6.4–6.5
    and that calling `generateReminders` twice with the same input returns deeply equal results
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.7_

- [x] 7. Implement the AIProvider interface and CloudflareWorkersAI adapter stub
  - Create `engine/extractor/ai-provider.ts` exporting `AIProvider`, `AIImageRequest`,
    `AIMessagePart` interfaces exactly as in the design
  - Create `engine/extractor/workers-ai.ts` exporting `CloudflareWorkersAIProvider` implementing
    `AIProvider`; constructor takes `(ai, model: string)`; both methods call `ai.run(model, input)`
    and return `(result as any).response as string`; use a type alias for the AI binding handle
    rather than `any` on the class itself — define `type WorkersAIHandle = { run(model: string, input: unknown): Promise<unknown> }`
  - Write a unit test in `engine/extractor/workers-ai.test.ts` with a mock AI handle asserting both
    methods forward the prompt and return a string
  - _Requirements: 2.4, 2.5, 9.6_

- [x] 8. Implement the Pages Function (`functions/ai.ts`) and wire it to the AIProvider
  - Create `apps/medicaid-work/functions/ai.ts` exporting `onRequestPost` as a Cloudflare Pages
    Function; interface `Env { AI: WorkersAiBinding; MODEL_ID: string }`
  - On POST: parse `{ task, imageBase64, mimeType }` from the JSON body; construct
    `CloudflareWorkersAIProvider(context.env.AI, context.env.MODEL_ID)`; dispatch to
    `provider.analyzeImage` for `task === "explain"` or `provider.extractFacts` for `task === "facts"`;
    return `{ text: rawString }` as JSON; on error return `{ error: message }` with status 500
  - No API key in source; model id read from `context.env.MODEL_ID` only
  - Write a unit test with a mocked `env.AI` asserting the function routes correctly and returns `{ text }`
  - _Requirements: 1.3, 2.5, 9.6_

- [x] 9. Build the minimal single-page UI (end-to-end slice smoke screen)
  - Create `apps/medicaid-work/public/index.html` as a plain HTML page (no framework yet) with:
    a file `<input>` for notice upload, a "Check" button, and a `<div id="result">` area
  - Create `apps/medicaid-work/src/main.ts` that on button click: reads the file as base64, POSTs to
    `/api/ai` with `task: "explain"`, receives `{ text }`, then calls the stub `evaluate()` with an
    empty `Facts` object, and writes the `Decision.status` and first reason's `source` into `#result`
  - Add a persistent `<div id="banner">` reading "Not an official decision" visible at all times;
    style it with inline CSS so it is visible without scrolling at ≥ 320 px viewport width
  - `vitest --run` must still pass (this task adds no new tests but must not break existing ones)
  - _Requirements: 1.8, 9.1_

- [x] 10. Checkpoint — end-to-end slice verification
  - Ensure all tests pass with `vitest --run`
  - Confirm the banner renders at ≥ 320 px
  - Ask the user if they have any questions before continuing with the full rule pack

---

### Milestone 2 — Full Medicaid CE rule pack (all clauses)

- [x] 11. Implement mandatory-exception clauses: `age-under-19`, `medicare`, `categorically-needy`, `prior-inmate`
  - Create four files in `engine/rules/medicaid-ce/clauses/`:
    - `age-under-19.ts`: `SOURCE = "SSA §1902(xx)(1)(A)"`; EXEMPT when `ageYears < 19`
    - `medicare.ts`: `SOURCE = "SSA §1902(xx)(1)(B)"`; EXEMPT when `entitledToMedicarePartA` or
      `enrolledInMedicarePartB`
    - `categorically-needy.ts`: `SOURCE = "SSA §1902(xx)(1)(C)"`; EXEMPT when
      `isMandatoryCategoricallyNeedy`
    - `prior-inmate.ts`: `SOURCE = "SSA §1902(xx)(1)(D)"`; EXEMPT when `wasInmateInPriorThreeMonths`
  - Each file: pure function, never throws, all three statuses reachable, with a co-located `.test.ts`
    with unit tests for EXEMPT and NEEDS_MORE branches
  - _Requirements: 3.17, 3.18, 3.19, 3.20_

- [x] 12. Register mandatory-exception clauses in `evaluate()` and test ordering
  - Add the four mandatory-exception clauses from Task 11 to the `clausesOf("mandatory-exception")`
    array in `engine/rules/medicaid-ce/index.ts` in the correct order
  - Add unit tests to `index.test.ts`: a person with `ageYears: 17` returns EXEMPT even when
    `workHoursThisMonth: 200`; a person with `wasInmateInPriorThreeMonths: true` returns EXEMPT
  - _Requirements: 3.17, 3.18, 3.19, 3.20, 3.27_

- [x] 13. Implement specified-exclusion clauses (Part 1): `foster-youth`, `aian`, `caretaker`
  - Create three files in `engine/rules/medicaid-ce/clauses/`:
    - `foster-youth.ts`: `SOURCE = "SSA §1902(xx)(3)(A)"`; EXEMPT when `isFormerFosterYouth`
    - `aian.ts`: `SOURCE = "SSA §1902(xx)(3)(B)"`; EXEMPT when `isAmericanIndianOrAlaskaNative`
    - `caretaker.ts`: `SOURCE = "SSA §1902(xx)(3)(C)"`; EXEMPT when `isCaretakerOfChildUnder14`
      OR `isCaretakerOfDisabledIndividual`
  - Each with co-located `.test.ts` covering both OR branches for `caretaker`
  - _Requirements: 3.8, 3.9, 3.10_

- [x] 14. Implement specified-exclusion clauses (Part 2): `veteran-total-disability`, `medically-fragile`, `tanf-snap`
  - Create three files in `engine/rules/medicaid-ce/clauses/`:
    - `veteran-total-disability.ts`: `SOURCE = "SSA §1902(xx)(3)(D)"`
    - `medically-fragile.ts`: `SOURCE = "SSA §1902(xx)(3)(E)"`
    - `tanf-snap.ts`: `SOURCE = "SSA §1902(xx)(3)(F)"`; EXEMPT when `isCompliantWithTANFWorkRequirements`
      OR (`isMemberOfSNAPHousehold` AND `isExemptFromSNAPWorkRequirement === false`)
  - Each with co-located `.test.ts`; `tanf-snap` test covers all three distinct EXEMPT paths
  - _Requirements: 3.11, 3.12, 3.13_

- [x] 15. Implement specified-exclusion clauses (Part 3): `drug-treatment`, `public-inmate`, `pregnant-postpartum`
  - Create three files in `engine/rules/medicaid-ce/clauses/`:
    - `drug-treatment.ts`: `SOURCE = "SSA §1902(xx)(3)(G)"`
    - `public-inmate.ts`: `SOURCE = "SSA §1902(xx)(3)(H)"`
    - `pregnant-postpartum.ts`: `SOURCE = "SSA §1902(xx)(3)(I)"`; EXEMPT when `isPregnant` OR
      `isInPostpartumPeriod`
  - Each with co-located `.test.ts`; `pregnant-postpartum` covers both OR paths
  - _Requirements: 3.14, 3.15, 3.16_

- [x] 16. Register all specified-exclusion clauses in `evaluate()` and verify ordering
  - Add clauses from Tasks 13–15 to `clausesOf("specified-exclusion")` in `index.ts`
  - Unit tests: a person with `isFormerFosterYouth: true` returns EXEMPT; a person with
    `isMedicallyFragile: true` AND `workHoursThisMonth: 200` still returns EXEMPT (exclusion wins
    over qualifying activity); `isInmateOfPublicInstitution: true` EXEMPT vs.
    `wasInmateInPriorThreeMonths: true` EXEMPT (they are separate clauses in different groups)
  - _Requirements: 3.8–3.16, 3.27_

- [x] 17. Implement qualifying-activity clauses (Part 1): `community-service`, `work-program`, `education-half-time`
  - Create three files in `engine/rules/medicaid-ce/clauses/`:
    - `community-service.ts`: `SOURCE = "SSA §1902(xx)(2)(A)(ii)"`; MEETS when
      `communityServiceHoursThisMonth >= 80`
    - `work-program.ts`: `SOURCE = "SSA §1902(xx)(2)(A)(iii)"`; MEETS when
      `workProgramHoursThisMonth >= 80`
    - `education-half-time.ts`: `SOURCE = "SSA §1902(xx)(2)(A)(iv)"`; MEETS when
      `educationEnrolledHalfTime === true`
  - Each with co-located `.test.ts`
  - _Requirements: 3.2, 3.3, 3.4_

- [x] 18. Implement qualifying-activity clauses (Part 2): `combined-hours`, `income-580`, `seasonal-income`
  - Create three files in `engine/rules/medicaid-ce/clauses/`:
    - `combined-hours.ts`: `SOURCE = "SSA §1902(xx)(2)(A)(v)"`; MEETS when
      `combinedQualifyingHoursThisMonth >= 80`
    - `income-580.ts`: `SOURCE = "SSA §1902(xx)(2)(A)(vi)"`; MEETS when `monthlyIncome >= 580`;
      reason must note "federal minimum wage threshold: $7.25 × 80 hours = $580"
    - `seasonal-income.ts`: `SOURCE = "SSA §1902(xx)(2)(A)(vii)"`; MEETS when `isSeasonalWorker`
      AND `sixMonthAverageMonthlyIncome >= 580`
  - Each with co-located `.test.ts`; `seasonal-income` tests NEEDS_MORE when `isSeasonalWorker` is
    undefined
  - _Requirements: 3.5, 3.6, 3.7_

- [x] 19. Implement hardship clauses: `inpatient-hardship`, `disaster-unemployment`, `medical-travel`
  - Create three files in `engine/rules/medicaid-ce/clauses/`:
    - `inpatient-hardship.ts`: `SOURCE = "SSA §1902(xx)(4)(A)"`; EXEMPT when
      `isInInpatientOrNursingCare` AND `hardshipExemptionRequested`
    - `disaster-unemployment.ts`: `SOURCE = "SSA §1902(xx)(4)(B)"`; EXEMPT when
      `countyHasDisasterDeclarationOrHighUnemployment`
    - `medical-travel.ts`: `SOURCE = "SSA §1902(xx)(4)(C)"`; EXEMPT when
      `isOnExtendedMedicalTravel` AND `hardshipExemptionRequested`
  - Each with co-located `.test.ts`
  - _Requirements: 3.21, 3.22, 3.23_

- [x] 20. Implement verification-period clauses: `application-window`, `renewal-consecutive`
  - Create two files in `engine/rules/medicaid-ce/clauses/`:
    - `application-window.ts`: `SOURCE = "SSA §1902(xx)(5)(A)"`; NEEDS_MORE when
      `verificationType === "application"` AND `consecutiveVerificationMonthsRequired > 3`;
      reason explains the 3-month cap
    - `renewal-consecutive.ts`: `SOURCE = "SSA §1902(xx)(5)(B)"`; NEEDS_MORE when
      `verificationType === "renewal"` AND `stateHasDictatedSpecificMonths === true`; also
      documents that non-consecutive months are acceptable when `renewalMonthsProvided >= 1`
  - Each with co-located `.test.ts`
  - _Requirements: 3.24, 3.25, 3.26_

- [x] 21. Register all qualifying-activity, hardship, and verification clauses in `evaluate()` and test final ordering
  - Register clauses from Tasks 17–20 in the correct passes of `evaluate()`: qualifying-activity
    (Tasks 17–18), hardship+verification-period (Tasks 19–20)
  - Add integration tests to `index.test.ts`:
    - Each of the seven qualifying activities returns MEETS when at threshold and no exceptions set
    - A person who qualifies (80 work hours) AND faces an over-long verification window still gets
      MEETS (qualifying result is more protective for the current month), but `reasons` includes
      the verification-period NEEDS_MORE clause result
    - A person with `isInmateOfPublicInstitution: true` (exclusion, group 2) returns EXEMPT;
      a person with `wasInmateInPriorThreeMonths: true` (mandatory exception, group 1) also returns
      EXEMPT but earlier in the reasons chain
  - _Requirements: 3.1–3.26, 3.27, 3.28_

- [x] 22. Checkpoint — full rule pack verification
  - Ensure all tests pass with `vitest --run`
  - Confirm that every clause has a co-located `.test.ts` with at least MEETS/NEEDS_MORE branch tests
  - Ask the user if they have any questions before continuing with the extractor

---

### Milestone 3 — Extractor (notice + facts)

- [x] 23. Write prompt templates and the `NoticeExplanation` interface
  - Create `engine/extractor/prompts.ts` exporting two prompt-builder functions:
    `buildNoticePrompt()` returning a fully-rendered string; `buildFactsPrompt()` returning a
    fully-rendered string; both encode a JSON schema of their expected output and the reading-level
    constraint (≤ 20 words per sentence, 6th-grade)
  - The facts prompt must list every `Facts` field with a one-line description and instruct the model
    to output `null` for any field it cannot read
  - Prompts must NOT contain the words "MEETS", "EXEMPT", or any eligibility verdict
  - Add `NoticeExplanation` interface to `engine/types.ts` (fields: `request`, `deadlineDate`,
    `caseId`, `state`, `howToRespond`, `rawText`)
  - _Requirements: 1.5, 1.7, 2.1, 9.5_

- [x] 24. Implement `parseNoticeResponse` and `explainNotice()`
  - Create `engine/extractor/notice.ts` exporting `parseNoticeResponse(raw: string): NoticeExplanation`
    and `explainNotice(image, provider): Promise<NoticeExplanation>`
  - `parseNoticeResponse`: strip code fences, find the first balanced `{...}`, coerce fields; missing
    or malformed values become `null` (never `undefined`, never a throw); `rawText` is always the
    original raw string
  - `explainNotice`: calls `provider.analyzeImage` with `buildNoticePrompt()`; passes result to
    `parseNoticeResponse`; on provider error throws a typed `ExtractionError` (extend `Error`)
  - Write `engine/extractor/notice.test.ts` unit tests: valid JSON returns expected shape; malformed
    JSON returns all-null shape without throwing; test with a mock provider
  - _Requirements: 1.4, 1.6, 1.7_

- [x] 25. Implement `parseFactsResponse` and `extractFacts()`
  - Create `engine/extractor/facts.ts` exporting `parseFactsResponse(raw: string): Facts` and
    `extractFacts(image, provider): Promise<Facts>`
  - `parseFactsResponse`: same lenient JSON extraction as notice; `null`/absent → `undefined`;
    wrong-typed values discarded (field set to `undefined`); returns a valid `Facts` object never
    containing `null` on any field
  - `extractFacts`: calls `provider.extractFacts` with `buildFactsPrompt()`; passes result to
    `parseFactsResponse`; on provider error throws `ExtractionError`
  - Write `engine/extractor/facts.test.ts` unit tests: a response with all null values yields
    all-undefined `Facts`; a valid response with partial fields populates only those fields; wrong
    types are dropped
  - _Requirements: 2.1, 2.2, 2.3, 2.7_

- [x] 26. Checkpoint — extractor tests pass cleanly
  - Ensure all tests pass with `vitest --run`
  - Ask the user if they have any questions before continuing with the full form filler

---

### Milestone 4 — Full PDF form filler

- [x] 27. Derive and encode the Louisiana form coordinate map
  - Measure the LA form (`docs/sources/la-verification-form.pdf`) field positions using a PDF viewer
    (do not introduce a tool dependency; store coordinates as data)
  - Populate `engine/form/la.ts` with the full `LA_COORDINATE_MAP` covering all sections per the
    design: member info (p.3), Section A Working (p.4), Section B Education (p.5),
    Section C Work program (p.6), Section D Volunteering (p.7), Section E Caretaker (p.8),
    Section F Medically frail (p.9), Section G Signature (p.10)
  - Each entry is a `FieldCoordinate` (`page`, `x`, `y`, `size`, optional `maxWidth`)
  - _Requirements: 4.1, 4.2_

- [x] 28. Implement LA text overlay drawing helpers and the full LA fill path
  - Create `engine/form/pdf.ts` with helpers: `drawText(page, value, coord)` (skips the draw call
    when `value` is `undefined`), `drawCheckbox(page, coord)` (draws an "X" at the coordinate)
  - Implement the full LA fill path in `engine/form/la.ts`: a `fillLA(doc, facts)` function that
    iterates over all sections, checks each `Facts` field, and calls the appropriate helper;
    `undefined` fields are silently skipped (no placeholder text, no throw)
  - Update `engine/form/index.ts` `fillForm("LA", ...)` to call `fillLA`
  - Write tests in `engine/form/form.test.ts`: populate a full `Facts` fixture and assert the
    resulting `Uint8Array` is non-empty; populate empty `Facts` and assert no throw
  - _Requirements: 4.1, 4.2, 4.6_

- [x] 29. Implement the Nebraska plain-text declaration builder
  - Implement `engine/form/ne.ts` with `fillNE(facts): Promise<Uint8Array>`: create a new pdf-lib
    `PDFDocument`, embed the standard font, draw a header "Nebraska Medicaid Community Engagement
    Declaration", then draw: enrollee name (`facts.memberName` if added to `Facts`, else blank),
    case ID (`facts.caseId`), qualifying activity (from the MEETS clause reason), declaration date
    (today; accepted as a parameter `declarationDate: Date` for purity)
  - Update `engine/form/index.ts` to route `state === "NE"` to `fillNE`
  - Add the `caseId` and `memberName` fields to `engine/types.ts` `Facts` if not already present
  - Write tests asserting that `fillForm({}, "NE", undefined, new Date("2027-03-15"))` resolves to a
    non-empty `Uint8Array`
  - _Requirements: 4.3, 4.6, 4.7_

- [x] 30. Add `state` parameter routing and unsupported-state error guard to `fillForm`
  - Ensure `fillForm(facts, state)` accepts `"LA" | "NE"` per the `FormState` type
  - Define `UnsupportedFormStateError extends Error` in `engine/types.ts` and throw it for any state
    code not in `{ "LA", "NE" }`
  - Write a unit test: `fillForm({}, "XX" as any)` rejects with `UnsupportedFormStateError`
  - _Requirements: 4.7_

---

### Milestone 5 — Nebraska routes and full routes module

- [x] 31. Add Nebraska routes to the routes module
  - Extend `engine/routes/data.ts` with the NE route array: QR code / iServe online, mail, phone,
    local office (4 routes)
  - `getRoutes("NE")` must return exactly 4 routes; `getRoutes("XX")` must return `[]`
  - Extend `engine/routes/routes.test.ts` to assert all four NE routes have correct `method` values
  - _Requirements: 5.2, 5.3, 5.5_

---

### Milestone 6 — MCP server

- [x] 32. Scaffold the MCP server entry point and register all three tools
  - Create `mcp/index.ts` using `@modelcontextprotocol/sdk`; install the SDK as a dependency
  - Register three tools: `check_eligibility`, `explain_notice`, `fill_form` via
    `server.setRequestHandler(ListToolsRequestSchema, ...)`
  - Each tool definition includes its name, description, and a JSON schema for its input
  - The server uses `StdioServerTransport`; no Cloudflare Pages bindings anywhere in `mcp/`
  - _Requirements: 7.4, 7.5_

- [x] 33. Implement the `check_eligibility` tool with input validation
  - In `mcp/index.ts` (or a `mcp/tools.ts` module): handle `check_eligibility` by validating each
    field of the incoming JSON against the `Facts` interface (unknown keys dropped; wrong-typed fields
    rejected with a descriptive message); call `evaluate(facts)` from the engine; return the full
    `Decision` as the tool result
  - On validation failure: return `{ isError: true, content: [{ type: "text", text: "facts.X must be
    a number when provided" }] }` — never an uncaught throw
  - Write `mcp/tools.test.ts` with a valid Facts call asserting a Decision is returned, and an
    invalid-type call asserting a structured error result
  - _Requirements: 7.1, 7.6_

- [x] 34. Implement the `explain_notice` tool
  - Handle `explain_notice` by validating `{ imageBase64: string }`; construct the AIProvider from
    the host-supplied environment (never a committed key); call `explainNotice`; return the
    `NoticeExplanation` as the tool result; validation failure → structured MCP error
  - Write a test with a mocked provider asserting the tool returns a `NoticeExplanation`
  - _Requirements: 7.2, 7.6_

- [x] 35. Implement the `fill_form` tool
  - Handle `fill_form` by validating `{ facts: Facts, state: "LA" | "NE" }`; call `fillForm(facts,
    state)`; base64-encode the resulting `Uint8Array`; return `{ pdfBase64: string }` as the tool
    result; validation failure or `UnsupportedFormStateError` → structured MCP error
  - Write a test asserting the tool returns a non-empty `pdfBase64` string for a minimal valid input
  - _Requirements: 7.3, 7.6_

- [x] 36. Checkpoint — MCP server tests pass cleanly
  - Ensure all tests pass with `vitest --run`
  - Ask the user if they have any questions before continuing with app polish

---

### Milestone 7 — App UI polish, Sample_Mode gate, safety/compliance

- [x] 37. Build the multi-step app UI (Step 1: notice intake)
  - Replace the minimal HTML from Task 9 with a proper step-flow page using vanilla HTML/CSS/TS
    (no framework unless it fits in the < 100 kB gzipped budget)
  - Step 1: camera capture `<input type="file" accept="image/*" capture="environment">` with the
    label "Take a photo of your notice"
  - In production mode: allow any JPEG/PNG from camera or file picker
  - The "Not an official decision" banner must be fixed to the viewport top (CSS `position: sticky`
    or `fixed`), visible without scrolling at ≥ 320 px
  - Display `NoticeExplanation` fields (request, deadline, case ID) after notice is processed
  - _Requirements: 1.4, 1.8, 9.1_

- [x] 38. Implement Sample_Mode gate (`gateFileInput()`) for notice and proof intake
  - Add `window.__SAMPLE_MODE__: boolean` declaration to the app's type definitions
  - Implement `gateFileInput(inputEl: HTMLInputElement)` in `apps/medicaid-work/src/sample-mode.ts`:
    when `__SAMPLE_MODE__` is true, replace the file input with a `<select>` listing the bundled
    sample documents; add drag-drop and paste handlers that call `evt.preventDefault()` and return
    when Sample_Mode is active; render "Do not upload real documents" as a visible label directly
    adjacent to the input element
  - Apply `gateFileInput` to every file input in the app (notice and proof intake)
  - Write a unit test: when `__SAMPLE_MODE__ = true`, `gateFileInput` blocks a DataTransfer with a
    non-sample file
  - _Requirements: 1.1, 1.2, 2.6, 9.2, 9.3_

- [x] 39. Build Step 2 (proof intake) and Step 3 (Decision + routes display)
  - Step 2: same camera capture gate as Step 1; include a manual fallback for each `Facts` field
    (plain-language labels, correct `input` types, no legalese)
  - Step 3: display the Decision status (MEETS / EXEMPT / NEEDS_MORE) with each `ClauseResult`
    reason and its `source` citation; display all `SubmissionRoute` entries from `getRoutes(state)`;
    show the persistent "Not an official decision" banner
  - The page must never trigger any network request to an agency, email relay, fax service, or other
    external endpoint; include a comment in the source asserting this invariant
  - _Requirements: 1.4, 1.8, 3.30, 5.4, 9.1, 9.4_

- [x] 40. Build Step 4 (form download, .ics downloads, and navigation warning)
  - Call `fillForm(facts, state)` in-browser using pdf-lib; offer the resulting bytes as a download
    via `URL.createObjectURL(new Blob([bytes])) + <a download="form.pdf">` — no server transmission
  - Compute `renewalDate` as 6 calendar months after `deadlineDate`; call `generateReminders`; offer
    both `.ics` files as separate `<a download>` links
  - Implement the navigation warning: attach a `beforeunload` handler and an SPA route-change guard
    that shows "Your filled form will not be saved — download it first" if the user leaves Step 4
    without downloading the PDF
  - Write a unit test: the `beforeunload` handler fires and sets `event.returnValue` before download
    is marked complete
  - _Requirements: 4.4, 4.5, 6.6, 9.7_

- [x] 41. Add Content-Security-Policy header and production build config
  - Add a `_headers` file (or Pages `wrangler.toml` headers config) in `apps/medicaid-work/public/`
    with the CSP from the design: `default-src 'self'; img-src 'self' blob: data:; script-src 'self';
    connect-src 'self'; style-src 'self'; object-src 'none'; frame-ancestors 'none'`
  - Configure the production build (Vite or esbuild) to output a bundle under 100 kB gzipped; add
    a CI step (npm script `size-check`) that runs `gzip -c dist/assets/*.js | wc -c` and fails if
    the result exceeds 102400
  - Add a CI secret-scan step (npm script `secret-scan`) that runs `grep -r` for patterns
    `api_key`, `API_KEY`, `Bearer `, `sk-`, `-----BEGIN` in `engine/`, `apps/`, `mcp/` and fails
    on any match
  - _Requirements: 9.6, 9.8_

- [x] 42. Checkpoint — full app smoke test
  - Ensure all tests pass with `vitest --run`
  - Verify the bundle size gate (`npm run size-check`) does not fail on a production build
  - Ask the user if they have any questions before continuing with property-based tests

---

### Milestone 8 — Property-based tests (Properties 1–9)

- [x] 43. Implement Property 1: no clause ever throws
  - Create `engine/rules/medicaid-ce/arbitraries.ts` with the full `factsArbitrary` `fc.record` as
    specified in the design (every `Facts` field wrapped in `fc.option({ nil: undefined })`)
  - Also export `qualifyingFactsSingleFlag`, `mandatoryExceptionFacts`, and `monotonePairArbitrary`
    arbitraries for use in later property tests
  - In `engine/rules/medicaid-ce/index.test.ts`, add a `fc.assert` using `factsArbitrary`: for each
    clause in the pack, assert `clause.check(facts)` does not throw and returns a `ClauseResult` with
    `status` in `{ MEETS, EXEMPT, NEEDS_MORE }` and a non-empty `reason`; run `vitest --run` and
    confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 1: No clause ever throws`
  - _Requirements: 8.1, 3.28, 8.6, 8.7_

- [x] 44. Implement Property 2: every result cites its source
  - In the co-located `.test.ts` for each clause, add an `fc.assert` asserting that for any generated
    `Facts`, `clause.check(facts).source === SOURCE` and `source` is non-empty
  - In `engine/rules/medicaid-ce/index.test.ts`, add a pack-level assertion: for any `facts`,
    every entry in `evaluate(facts).reasons` has a non-empty `source`; run `vitest --run` and
    confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 2: Every result cites its source`
  - _Requirements: 8.2, 3.30, 8.6, 8.7_

- [x] 45. Implement Property 3: any single qualifying activity at threshold ⇒ MEETS
  - In `engine/rules/medicaid-ce/index.test.ts`, add a `fc.assert` using `qualifyingFactsSingleFlag`:
    one qualifying field at threshold, all other qualifying fields `undefined`, all exclusion/exception
    flags `undefined` or `false`, `ageYears` ∈ [19, 64]
  - Assert `evaluate(facts).status === "MEETS"`; run `vitest --run` and confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 3: Single qualifying activity ⇒ MEETS`
  - _Requirements: 8.4, 3.1–3.7, 8.6, 8.7_

- [x] 46. Implement Property 4: FormFiller never throws on partial facts
  - In `engine/form/form.test.ts`, add a `fc.assert` using the full `factsArbitrary` from
    `engine/rules/medicaid-ce/arbitraries.ts`: for any generated `Facts` (including all-`undefined`),
    both `fillForm(facts, "LA", templateBytes)` and `fillForm(facts, "NE", undefined, new Date("2027-01-01"))`
    resolve to a non-empty `Uint8Array` without throwing; load LA template bytes as a fixture in
    `beforeAll`; run `vitest --run` and confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 4: FormFiller never throws on partial facts`
  - _Requirements: 4.6, 4.1, 4.3, 8.6, 8.7_

- [x] 47. Implement Property 5: any mandatory exception ⇒ EXEMPT (ordering)
  - In `engine/rules/medicaid-ce/index.test.ts`, add a `fc.assert` using `mandatoryExceptionFacts`:
    exactly one mandatory-exception condition set to a truthy/threshold value; qualifying fields also
    set to threshold values to verify that ordering overrides qualifying activities
  - Assert `evaluate(facts).status === "EXEMPT"`; run `vitest --run` and confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 5: Mandatory exception ⇒ EXEMPT`
  - _Requirements: 8.5, 3.17–3.20, 3.27, 8.6, 8.7_

- [x] 48. Implement Property 6: monotonicity on combined hours
  - In `engine/rules/medicaid-ce/index.test.ts`, add a `fc.assert` using `monotonePairArbitrary`:
    an arbitrary `Facts` A plus a positive integer delta d; construct B with
    `combinedQualifyingHoursThisMonth = (A.combinedQualifyingHoursThisMonth ?? 0) + d`; define
    `notWorse`: EXEMPT > MEETS > NEEDS_MORE; assert `notWorse(evaluate(B).status, evaluate(A).status)`;
    run `vitest --run` and confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 6: Monotonicity on combined hours`
  - _Requirements: 8.3, 8.6, 8.7_

- [x] 49. Implement Property 7: reminder generator is pure and RFC 5545 complete
  - In `engine/reminders/reminders.test.ts`, add a `fc.assert` using a date arbitrary in
    [2027-01-01, 2030-12-31]; call `generateReminders(deadline, renewalDate)` twice with the same input
  - Assert: returns exactly 2 reminders; renewal `dtstart` equals deadline + 6 calendar months;
    each `serializeICS(r)` contains `BEGIN:VEVENT`, `DTSTART`, `DTEND`, `SUMMARY`, `DESCRIPTION`,
    `UID`, `END:VEVENT`; both calls return deeply equal results; run `vitest --run` and confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 7: Reminder generator pure + RFC 5545`
  - _Requirements: 6.1–6.3, 6.7, 8.6, 8.7_

- [x] 50. Implement Property 8: notice parsing always yields a complete shape
  - In `engine/extractor/notice.test.ts`, add a `fc.assert` using `fc.string()` as the model-output
    arbitrary (valid JSON, fenced JSON, and garbage)
  - Assert: `parseNoticeResponse(s)` never throws; the result has all six keys present (never an
    undefined key; nullable values are fine); run `vitest --run` and confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 8: Notice parsing complete shape`
  - _Requirements: 1.7, 1.6, 8.6, 8.7_

- [x] 51. Implement Property 9: facts parsing uses undefined, never null
  - In `engine/extractor/facts.test.ts`, add a `fc.assert` using a partial-response arbitrary:
    `fc.record` with every `Facts` field mapped to `fc.oneof(fc.constant(null), fc.constant(undefined),
    fc.string(), fc.integer(), fc.boolean())` serialized to JSON
  - Assert: `parseFactsResponse(json)` never throws; every present field has the correct concrete type
    or is `undefined`; no field is `null`; run `vitest --run` and confirm no failures
  - `numRuns: 100`; tag: `// Feature: notice-engine-medicaid, Property 9: Facts parsing uses undefined`
  - _Requirements: 2.3, 2.7, 8.6, 8.7_

- [x] 52. Final checkpoint — all tests pass and full suite is green
  - Run `vitest --run` and confirm zero failures across all test files
  - Run `npm run size-check` and confirm the production bundle is under 100 kB gzipped
  - Run `npm run secret-scan` and confirm no hardcoded secrets are found
  - Ensure all clause files have a co-located `.test.ts`
  - Ensure the "Not an official decision" banner appears on every screen that shows a Decision or
    NoticeExplanation, visible without scrolling at ≥ 320 px
  - Ask the user if they have any final questions

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation — the slice from Tasks 1–9 is runnable from day 1
- Property tests (Tasks 43–51) validate universal correctness; unit tests in each clause validate specific examples
- The `factsArbitrary` in `arbitraries.ts` is shared across all property tests to avoid duplication
- `vitest --run` must pass after every task; never leave the suite broken between tasks

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "4", "5", "6", "7"] },
    { "id": 2, "tasks": ["3", "8"] },
    { "id": 3, "tasks": ["9"] },
    { "id": 4, "tasks": ["10"] },
    { "id": 5, "tasks": ["11", "17", "18", "19", "20"] },
    { "id": 6, "tasks": ["12", "13", "14", "15"] },
    { "id": 7, "tasks": ["16"] },
    { "id": 8, "tasks": ["21"] },
    { "id": 9, "tasks": ["22"] },
    { "id": 10, "tasks": ["23"] },
    { "id": 11, "tasks": ["24", "25"] },
    { "id": 12, "tasks": ["26"] },
    { "id": 13, "tasks": ["27"] },
    { "id": 14, "tasks": ["28", "29"] },
    { "id": 15, "tasks": ["30", "31"] },
    { "id": 16, "tasks": ["32"] },
    { "id": 17, "tasks": ["33", "34", "35"] },
    { "id": 18, "tasks": ["36"] },
    { "id": 19, "tasks": ["37"] },
    { "id": 20, "tasks": ["38", "39", "40", "41"] },
    { "id": 21, "tasks": ["42"] },
    { "id": 22, "tasks": ["43", "44", "45", "46", "47", "48", "49", "50", "51"] },
    { "id": 23, "tasks": ["52"] }
  ]
}
```
