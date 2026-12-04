# Requirements Document

## Introduction

Notice to Done — Medicaid Edition is a mobile-first web application that helps low-income adults (19–64)
understand and respond to Medicaid community engagement verification notices. By 2027-01-01, 43 states and D.C.
must enforce work requirements under P.L. 119-21 §71119 (SSA §1902(xx)). Notices are written at a 14th-grade
reading level; 92% of people who lost coverage in early enforcement states never responded to a request.

This spec covers two deliverables that share a single codebase:

1. **`engine/`** — the shared skeleton: notice extractor, fact extractor, Medicaid rule pack, PDF form filler,
   per-state submission routes, calendar reminder generator, and MCP server.
2. **`apps/medicaid-work/`** — the Cloudflare Pages app that orchestrates the engine for end users through a
   camera-first mobile UI.

The core user flow is: photograph notice → plain-language explanation → photograph proof → extract facts →
rules engine decides (MEETS / EXEMPT / NEEDS_MORE) with cited statute → fill official state form → download
PDF → view submission routes → download .ics calendar reminders.

## Glossary

- **App**: The `apps/medicaid-work/` Cloudflare Pages application served to end users.
- **AIProvider**: A TypeScript adapter interface that wraps Cloudflare Workers AI (or any future model) so the
  underlying model can be swapped without changing application code.
- **ClauseResult**: The return type `{ status: "MEETS" | "EXEMPT" | "NEEDS_MORE", reason: string, source: string }`
  produced by each rule clause check function.
- **Decision**: The aggregate output of `evaluate(facts)` — a `ClauseResult` plus any supporting clause results.
- **Engine**: The `engine/` directory; a dependency-free shared module. No app-specific code lives here.
- **Extractor**: The `engine/extractor/` module that calls the AIProvider to read notices and proof documents
  and returns structured data.
- **Facts**: The typed TypeScript interface that is the sole boundary between the Extractor and the Rules Engine.
  The Extractor writes it; `evaluate()` reads it. They never share mutable state.
- **FormFiller**: The `engine/form/` module that uses pdf-lib to overlay extracted facts onto the state's
  official PDF at exact coordinates.
- **MCPServer**: The MCP server in `mcp/` built with `@modelcontextprotocol/sdk`. Exposes tools to AI assistants.
- **NoticeExplanation**: The structured plain-language output produced by the Extractor from a notice image.
- **ProofDocument**: Any document the user photographs as evidence of qualifying activity (pay stub, school
  schedule, volunteer letter, etc.).
- **RulePack**: A TypeScript module in `engine/rules/<program>/` that exports a `RulePack` metadata object and a
  pure `evaluate(facts: Facts): Decision` function.
- **Rules_Engine**: The evaluation logic in `engine/rules/medicaid-ce/index.ts` that aggregates clause results
  into a final Decision.
- **Reminder_Generator**: The `engine/reminders/` module that produces `.ics` calendar event files.
- **Routes_Module**: The `engine/routes/` module that returns per-state submission route data.
- **State**: A US state whose Medicaid program enforces community engagement requirements. Currently supported:
  Louisiana, Nebraska.
- **Sample_Mode**: A runtime flag indicating the app is running as the public demo; restricts file input to
  bundled sample documents only.

---

## Requirements

### Requirement 1: Notice Photo Intake

**User Story:** As a Medicaid enrollee, I want to photograph my mailed verification notice, so that I can
understand what the state is asking me to do and by when.

#### Acceptance Criteria

1. WHEN the user is in Sample_Mode, THE App SHALL display the text "Do not upload real documents" adjacent to
   every camera or file input element before the user activates it.
2. WHEN the user is in Sample_Mode, THE App SHALL restrict notice intake to the bundled set of sample notice
   images and SHALL NOT allow selection of files from the device camera roll or filesystem.
3. WHEN the user submits a notice image, THE App SHALL send the image to the AIProvider via the single
   `functions/ai.ts` Pages Function and SHALL NOT transmit the image bytes to any third-party service.
4. WHEN the AIProvider returns a notice extraction result, THE App SHALL display a NoticeExplanation to the
   user containing: the agency's plain-language request, the response deadline date, the case ID, and all
   available submission routes for the detected state.
5. THE Extractor SHALL produce a NoticeExplanation whose every sentence is written at no higher than a 6th-grade
   reading level, uses everyday words, avoids legalese, and contains no sentence longer than 20 words.
6. IF the AIProvider returns an error or the image is unreadable, THEN THE App SHALL display a plain-language
   error message and SHALL offer the user the option to retake the photo or select a different image.
7. THE Extractor SHALL return a NoticeExplanation that includes at minimum these fields: `request` (string),
   `deadlineDate` (ISO 8601 date string or null), `caseId` (string or null), `state` (two-letter code or null).
8. THE App SHALL display a persistent "Not an official decision" banner on every screen that shows a
   NoticeExplanation or a Decision.

---

### Requirement 2: Proof Document Fact Extraction

**User Story:** As a Medicaid enrollee, I want to photograph my pay stub, school schedule, or volunteer letter,
so that the app can automatically read the evidence I need to submit.

#### Acceptance Criteria

1. WHEN the user submits a proof document image, THE Extractor SHALL call the AIProvider and return a Facts
   object populated with the fields it can read from that image.
2. THE Extractor SHALL accept proof documents of the following types: pay stub, school schedule, volunteer
   letter, employer letter, work program record, and drug/alcohol treatment record.
3. WHEN a required Facts field cannot be determined from the image, THE Extractor SHALL set that field to
   `undefined` rather than returning an error, so the Rules_Engine can emit a `NEEDS_MORE` result for that field.
4. THE AIProvider adapter SHALL implement the `AIProvider` TypeScript interface so that the underlying model
   (initially Cloudflare Workers AI `env.AI`) can be replaced by editing a single module without changing
   Extractor or Rules_Engine code.
5. THE App SHALL bind the Cloudflare Workers AI model exclusively through the `functions/ai.ts` Pages Function
   using the `env.AI` binding and SHALL NOT store API keys in any source file or committed configuration file.
6. WHEN the user is in Sample_Mode, THE App SHALL restrict proof document intake to the bundled set of sample
   proof images and SHALL NOT allow selection of files from the device camera roll or filesystem.
7. THE Facts interface SHALL be a TypeScript interface in strict mode with no `any` types. Every field SHALL be
   typed with a concrete type or `undefined`.

---

### Requirement 3: Medicaid Community Engagement Rule Pack

**User Story:** As a Medicaid enrollee, I want the app to tell me whether I meet the community engagement
requirement, so that I know exactly what I need to do before the deadline.

#### Acceptance Criteria

**Qualifying activities (SSA §1902(xx)(2)(A))**

1. WHEN `facts.workHoursThisMonth` is defined and `facts.workHoursThisMonth >= 80`, THE Rules_Engine SHALL
   return `{ status: "MEETS" }` citing `SSA §1902(xx)(2)(A)(i)`.
2. WHEN `facts.communityServiceHoursThisMonth` is defined and `facts.communityServiceHoursThisMonth >= 80`,
   THE Rules_Engine SHALL return `{ status: "MEETS" }` citing `SSA §1902(xx)(2)(A)(ii)`.
3. WHEN `facts.workProgramHoursThisMonth` is defined and `facts.workProgramHoursThisMonth >= 80`, THE
   Rules_Engine SHALL return `{ status: "MEETS" }` citing `SSA §1902(xx)(2)(A)(iii)`.
4. WHEN `facts.educationEnrolledHalfTime` is `true`, THE Rules_Engine SHALL return `{ status: "MEETS" }`
   citing `SSA §1902(xx)(2)(A)(iv)`.
5. WHEN `facts.combinedQualifyingHoursThisMonth` is defined and
   `facts.combinedQualifyingHoursThisMonth >= 80`, THE Rules_Engine SHALL return `{ status: "MEETS" }`
   citing `SSA §1902(xx)(2)(A)(v)`.
6. WHEN `facts.monthlyIncome` is defined and `facts.monthlyIncome >= 580`, THE Rules_Engine SHALL return
   `{ status: "MEETS" }` citing `SSA §1902(xx)(2)(A)(vi)` with the reason noting the federal minimum wage
   threshold of $7.25 × 80 hours = $580.
7. WHEN `facts.isSeasonalWorker` is `true` and `facts.sixMonthAverageMonthlyIncome` is defined and
   `facts.sixMonthAverageMonthlyIncome >= 580`, THE Rules_Engine SHALL return `{ status: "MEETS" }` citing
   `SSA §1902(xx)(2)(A)(vii)`.

**Specified excluded individuals (SSA §1902(xx)(3))**

8. WHEN `facts.isFormerFosterYouth` is `true`, THE Rules_Engine SHALL return `{ status: "EXEMPT" }` citing
   `SSA §1902(xx)(3)(A)` (former foster care youth under SSA §1902(a)(10)(A)(i)(IX)).
9. WHEN `facts.isAmericanIndianOrAlaskaNative` is `true`, THE Rules_Engine SHALL return `{ status: "EXEMPT" }`
   citing `SSA §1902(xx)(3)(B)` (American Indian / Alaska Native eligible for IHS).
10. WHEN `facts.isCaretakerOfChildUnder14` is `true` OR `facts.isCaretakerOfDisabledIndividual` is `true`,
    THE Rules_Engine SHALL return `{ status: "EXEMPT" }` citing `SSA §1902(xx)(3)(C)` (parent, guardian,
    caretaker relative, or family caregiver of a dependent child age 13 or under or of a disabled individual).
11. WHEN `facts.isVeteranWithTotalDisabilityRating` is `true`, THE Rules_Engine SHALL return
    `{ status: "EXEMPT" }` citing `SSA §1902(xx)(3)(D)`.
12. WHEN `facts.isMedicallyFragile` is `true`, THE Rules_Engine SHALL return `{ status: "EXEMPT" }` citing
    `SSA §1902(xx)(3)(E)` (medically frail or special medical needs: blind or disabled, SUD, disabling mental
    disorder, physical/intellectual/developmental disability impairing ≥1 ADL, or serious/complex condition).
13. WHEN `facts.isCompliantWithTANFWorkRequirements` is `true` OR (`facts.isMemberOfSNAPHousehold` is `true`
    AND `facts.isExemptFromSNAPWorkRequirement` is `false`), THE Rules_Engine SHALL return
    `{ status: "EXEMPT" }` citing `SSA §1902(xx)(3)(F)`.
14. WHEN `facts.isInDrugAlcoholTreatment` is `true`, THE Rules_Engine SHALL return `{ status: "EXEMPT" }`
    citing `SSA §1902(xx)(3)(G)`.
15. WHEN `facts.isInmateOfPublicInstitution` is `true`, THE Rules_Engine SHALL return `{ status: "EXEMPT" }`
    citing `SSA §1902(xx)(3)(H)`.
16. WHEN `facts.isPregnant` is `true` OR `facts.isInPostpartumPeriod` is `true`, THE Rules_Engine SHALL return
    `{ status: "EXEMPT" }` citing `SSA §1902(xx)(3)(I)`.

**Mandatory exceptions (SSA §1902(xx)(1))**

17. WHEN `facts.ageYears` is defined and `facts.ageYears < 19`, THE Rules_Engine SHALL return
    `{ status: "EXEMPT" }` citing `SSA §1902(xx)(1)(A)` (under age 19).
18. WHEN `facts.entitledToMedicarePartA` is `true` OR `facts.enrolledInMedicarePartB` is `true`, THE
    Rules_Engine SHALL return `{ status: "EXEMPT" }` citing `SSA §1902(xx)(1)(B)`.
19. WHEN `facts.isMandatoryCategoricallyNeedy` is `true`, THE Rules_Engine SHALL return
    `{ status: "EXEMPT" }` citing `SSA §1902(xx)(1)(C)`.
20. WHEN `facts.wasInmateInPriorThreeMonths` is `true`, THE Rules_Engine SHALL return `{ status: "EXEMPT" }`
    citing `SSA §1902(xx)(1)(D)` (inmate at any point in the 3 months before the current month).

**Optional short-term hardship (state option)**

21. WHEN `facts.isInInpatientOrNursingCare` is `true` AND `facts.hardshipExemptionRequested` is `true`, THE
    Rules_Engine SHALL return `{ status: "EXEMPT" }` citing `SSA §1902(xx)(4)(A)` (inpatient, nursing
    facility, ICF, or psychiatric care; on request).
22. WHEN `facts.countyHasDisasterDeclarationOrHighUnemployment` is `true`, THE Rules_Engine SHALL return
    `{ status: "EXEMPT" }` citing `SSA §1902(xx)(4)(B)` (county with federal disaster declaration or
    unemployment ≥ the lesser of 8% or 1.5× the national rate).
23. WHEN `facts.isOnExtendedMedicalTravel` is `true` AND `facts.hardshipExemptionRequested` is `true`, THE
    Rules_Engine SHALL return `{ status: "EXEMPT" }` citing `SSA §1902(xx)(4)(C)` (extended travel for
    medical care; on request).

**Verification period rules**

24. WHEN `facts.verificationType` is `"application"` AND `facts.consecutiveVerificationMonthsRequired` is
    defined AND `facts.consecutiveVerificationMonthsRequired > 3`, THE Rules_Engine SHALL return
    `{ status: "NEEDS_MORE" }` with reason noting the state may require at most 3 consecutive months at
    application, citing `SSA §1902(xx)(5)(A)`.
25. WHEN `facts.verificationType` is `"renewal"` AND `facts.renewalMonthsProvided` is defined AND
    `facts.renewalMonthsProvided >= 1`, THE Rules_Engine SHALL accept non-consecutive months and SHALL NOT
    require that those months be consecutive, citing `SSA §1902(xx)(5)(B)`.
26. WHEN `facts.verificationType` is `"renewal"` AND `facts.stateHasDictatedSpecificMonths` is `true`, THE
    Rules_Engine SHALL return `{ status: "NEEDS_MORE" }` with reason noting the state may not dictate which
    specific months the enrollee must prove, citing `SSA §1902(xx)(5)(B)`.

**General engine rules**

27. THE Rules_Engine SHALL evaluate mandatory exceptions before specified exclusions, and SHALL evaluate
    specified exclusions before qualifying activities, so that the most protective result is returned first.
28. WHEN every checked Facts field relevant to a clause is `undefined`, THE Rules_Engine SHALL return
    `{ status: "NEEDS_MORE" }` for that clause rather than throwing an exception.
29. THE Rules_Engine SHALL never produce a Decision whose `status` is derived from LLM output. Every
    Decision SHALL be produced exclusively by deterministic clause check functions.
30. THE Rules_Engine SHALL include a `source` string in every ClauseResult that matches the exact citation
    string defined in that clause's `SOURCE` constant.

---

### Requirement 4: PDF Form Filling

**User Story:** As a Medicaid enrollee, I want the app to fill in the state's official form with my information,
so that I can download and submit a correctly completed document.

#### Acceptance Criteria

1. THE FormFiller SHALL use pdf-lib to overlay text at exact coordinates on the official Louisiana verification
   form PDF (`docs/sources/la-verification-form.pdf`, issued 2026-11-04) without converting the form to a
   fillable-field format.
2. THE FormFiller SHALL populate the following sections of the Louisiana form from the Facts object: Section A
   (Working — employer, hours, pay), Section B (Education — institution, enrollment status), Section C (Work
   program — program name, hours), Section D (Volunteering — organization, hours), Section E (Caretaker —
   dependent name, relationship, age), Section F (Medically frail — condition type), Section G (Signature —
   name, date).
3. THE FormFiller SHALL produce a Nebraska declaration summary document from the Facts object that includes
   the enrollee's name, case ID, qualifying activity, and declaration date.
4. WHEN the FormFiller produces a filled PDF, THE App SHALL offer it to the user as a client-side browser
   download using the browser's native `URL.createObjectURL` and `<a download>` mechanism.
5. THE FormFiller SHALL NOT transmit PDF bytes to any server, third-party service, or external endpoint.
   All PDF manipulation SHALL occur exclusively in the browser or in the Pages Function that serves the
   app bundle.
6. IF a Facts field required for a form section is `undefined`, THEN THE FormFiller SHALL leave that field
   blank in the PDF rather than throwing an error or inserting a placeholder string.
7. THE FormFiller SHALL accept a `state` parameter (`"LA"` or `"NE"`) and SHALL select the correct form
   template and coordinate map for that state.

---

### Requirement 5: Per-State Submission Routes

**User Story:** As a Medicaid enrollee, I want to see every way I can submit my completed form, so that I
can choose the method that works for me.

#### Acceptance Criteria

1. WHEN the detected or selected state is Louisiana, THE Routes_Module SHALL return all five submission
   routes: online (mymedicaid.la.gov), email (MyMedicaid@la.gov), fax (1-877-523-2987), mail (P.O. Box
   91283, Baton Rouge LA 70821-9278), and in-person.
2. WHEN the detected or selected state is Nebraska, THE Routes_Module SHALL return all four submission
   routes: QR code / iServe online, mail, phone, and local office.
3. THE Routes_Module SHALL return each route as a typed object containing at minimum: `method` (string enum),
   `label` (plain-language display string), `detail` (address, URL, phone number, or null), and `icon`
   (identifier string for the UI icon).
4. THE App SHALL display all returned submission routes on the results screen with the plain-language label
   and detail for each route.
5. THE Routes_Module SHALL be a pure data module with no I/O or side effects. Route data SHALL be encoded
   as static TypeScript constants, not fetched at runtime.

---

### Requirement 6: Calendar Reminders

**User Story:** As a Medicaid enrollee, I want to download a calendar reminder for my response deadline and
my renewal date, so that I do not miss the cutoff.

#### Acceptance Criteria

1. WHEN a `deadlineDate` is present in the NoticeExplanation, THE Reminder_Generator SHALL produce a `.ics`
   calendar event file for the 30-day response deadline.
2. THE Reminder_Generator SHALL produce a `.ics` calendar event file for the 6-month renewal date, computed
   as 6 calendar months after the response deadline date.
3. THE `.ics` files SHALL conform to RFC 5545 and SHALL include: `DTSTART`, `DTEND`, `SUMMARY`, `DESCRIPTION`,
   and `UID` fields.
4. THE `SUMMARY` field of the deadline reminder SHALL read: "Medicaid verification deadline — respond by
   [date]".
5. THE `SUMMARY` field of the renewal reminder SHALL read: "Medicaid renewal due — [date]".
6. WHEN the App renders the results screen, THE App SHALL offer both `.ics` files as separate client-side
   browser downloads using the browser's native `URL.createObjectURL` and `<a download>` mechanism.
7. THE Reminder_Generator SHALL accept only an ISO 8601 date string as input and SHALL NOT call `Date.now()`
   or any clock-dependent function internally, so that it remains a pure, deterministic function.

---

### Requirement 7: MCP Server

**User Story:** As an AI assistant developer, I want to call the Notice to Done engine via standard MCP tools,
so that I can integrate eligibility checking and form filling into any AI workflow.

#### Acceptance Criteria

1. THE MCPServer SHALL expose a `check_eligibility` tool that accepts a Facts-shaped JSON object and returns
   a Decision object (status, reason, source, and all clause results) produced by calling
   `evaluate(facts)` from the Medicaid CE rule pack.
2. THE MCPServer SHALL expose an `explain_notice` tool that accepts a base64-encoded notice image and returns
   a NoticeExplanation object by calling the Extractor with the AIProvider.
3. THE MCPServer SHALL expose a `fill_form` tool that accepts a Facts-shaped JSON object and a `state` string,
   calls the FormFiller, and returns the filled PDF as a base64-encoded string.
4. THE MCPServer SHALL be built with `@modelcontextprotocol/sdk` and SHALL live in the `mcp/` directory
   with its entry point at `mcp/index.ts`.
5. THE MCPServer SHALL import exclusively from `engine/` and SHALL NOT contain any app-specific UI code or
   Cloudflare Pages bindings.
6. WHEN a tool call argument fails TypeScript validation at runtime, THE MCPServer SHALL return a structured
   MCP error response with a descriptive message rather than throwing an unhandled exception.

---

### Requirement 8: Property-Based Tests

**User Story:** As a developer, I want property-based tests for every rule clause, so that I can prove
correctness over the full input space without writing every case by hand.

#### Acceptance Criteria

1. FOR ALL generated Facts inputs, every clause check function in `engine/rules/medicaid-ce/clauses/` SHALL
   return without throwing. (Property: no clause ever throws for any generated Facts input.)
2. FOR ALL generated Facts inputs, every ClauseResult returned by any clause check function SHALL contain a
   non-empty string in the `source` field that equals the clause's exported `SOURCE` constant. (Property:
   every result always includes a source citation.)
3. FOR ALL pairs `(facts_A, facts_B)` where `facts_B` is identical to `facts_A` except that
   `facts_B.combinedQualifyingHoursThisMonth > facts_A.combinedQualifyingHoursThisMonth`, THE Rules_Engine
   SHALL return a result for `facts_B` whose status is not worse than the result for `facts_A`. (Property:
   `evaluate()` is monotone on hours — more hours never makes status worse.)
4. FOR ALL Facts inputs where exactly one of qualifying activity flags A through G is set at the threshold
   value and all other qualifying fields are `undefined`, THE Rules_Engine SHALL return
   `{ status: "MEETS" }`. (Property: any person meeting any single qualifying activity A–G is always MEETS.)
5. FOR ALL Facts inputs where any mandatory exception field is `true`, THE Rules_Engine SHALL return a result
   whose `status` is `"EXEMPT"` and SHALL NOT return `"MEETS"` or `"NEEDS_MORE"`. (Property: any person
   matching a mandatory exception is never MEETS or NEEDS_MORE.)
6. THE test suite SHALL be written with Vitest as the test runner and fast-check as the property-based
   testing library. No other test runner SHALL be introduced.
7. WHEN the test suite is run with `vitest --run`, THE test suite SHALL complete without failures.

---

### Requirement 9: Safety and Compliance

**User Story:** As a user, I want to know the app's limits, so that I can make my own decisions with the
official information.

#### Acceptance Criteria

1. THE App SHALL display a persistent "Not an official decision" banner on every screen that shows a
   Decision, a NoticeExplanation, or any eligibility status. The banner SHALL be visible without scrolling
   on screens wider than 320 px.
2. WHEN the App is running in Sample_Mode, THE App SHALL display the text "Do not upload real documents"
   as a visible label directly adjacent to every camera or file input element.
3. WHEN the App is running in Sample_Mode, THE App SHALL block all file intake that is not drawn from the
   bundled sample document set, regardless of how the user triggers the input (drag-and-drop, paste, or
   file-picker).
4. THE App SHALL NOT transmit any form submission to an agency endpoint, email relay, fax service, or any
   other external service on the user's behalf.
5. THE Rules_Engine SHALL produce every eligibility verdict (MEETS / EXEMPT / NEEDS_MORE) through deterministic
   clause evaluation only. THE AIProvider SHALL NOT be called during `evaluate()` and SHALL NOT influence
   the Decision status.
6. THE Engine SHALL NOT include any committed `.env` file, hardcoded API key, hardcoded secret token, or
   hardcoded model credential in any source file or configuration file checked into version control.
7. IF the user attempts to navigate away from the results screen without downloading the filled form, THEN
   THE App SHALL display a warning that the filled form will not be saved and the user will need to redo the
   process.
8. THE App SHALL load within a < 100 kB gzipped initial JavaScript bundle size for the first page load,
   measured after a production build.
