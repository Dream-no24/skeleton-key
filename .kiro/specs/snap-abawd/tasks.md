# Implementation Plan: snap-abawd

## Tasks

- [x] 1. Add SNAP fields to `Facts` and the `snap-abawd` rule pack skeleton (`source.ts`, `index.ts`)
  - _Requirements: 1.1, 1.11, 1.12_
- [x] 2. Implement clauses with unit and property tests
  - [x] 2.1 `age-range` (18–64)
  - [x] 2.2 `work-hours`, `work-program`, `workfare`
  - [x] 2.3 `child-under-14`, `pregnant`, `unfit-for-work`, `exempt-general-work-requirements`, `indian`
  - _Requirements: 1.2–1.10_
- [x] 3. Pack-level property tests (purity, valid status, SOURCE, age bounds, removed exceptions)
  - _Requirements: 1.8, 1.9, 8.4_
- [x] 4. Tracker: `buildWindow`, `summarize`, `entryForDecision` with property tests
  - _Requirements: 2.1–2.3, 2.7_
- [x] 5. Engine extensions: SNAP notice prompt, `generateSnapReminders`, `getSnapRoutes`, export in `engine/package.json`
  - _Requirements: 6.1–6.3, 8.3_
- [x] 6. `apps/snap-abawd` shell: `index.html` (noindex, banners), `_headers`, `sample-flag.js`, `sample-mode.ts`
  - _Requirements: 4.3, 7.1, 7.2_
- [x] 7. `functions/ai.ts` (Pages Function) with contract test
  - _Requirements: 3.3, 3.4, 8.2_
- [x] 8. App controller: Notice → Proof → Months → Send, deciding reasons, citations, exemption checklist, tracker grid
  - _Requirements: 2.4–2.8, 3.1–3.8, 4.1–4.2, 5.1–5.3_
- [x] 9. Sample flow ("Use all sample proof": 44 h + 38 h = 82 h, month 2026-11), routes and `.ics`
  - _Requirements: 6.1–6.4, 7.3_
- [x] 10. jsdom flow test for the app
  - _Requirements: 3, 4, 5, 6, 7_
- [x] 11. `npm run build:snap` (`scripts/build-snap.mjs`) → `apps/snap-abawd/dist` with `/samples`; add workspace
  - _Requirements: 7.4, 8.1, 8.5_
- [x] 12. Final checkpoint: `vitest --run` green, `tsc --noEmit` clean, size check under 100 kB gzipped, secret scan clean
