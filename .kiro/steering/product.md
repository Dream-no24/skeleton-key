# Product

Notice to Done — a notice reader and deadline helper for people subject to Medicaid community engagement
or SNAP ABAWD work rules. One rules engine, two apps (Medicaid, SNAP ABAWD tracker), exposed as an MCP server.

## Purpose
People lose health coverage and food assistance over paperwork, not over work. The app reads a mailed
notice, explains it in plain language, decides status with a deterministic rules engine, fills the
state's official form, and shows every submission route with calendar reminders.

## Users
Low-income adults (19–64) on Medicaid expansion / SNAP. Mostly smartphone-only, no home broadband.
Mobile web, camera-first, no install, no account.

## Principles
- **Plain language.** Every user-facing text at roughly a 6th-grade reading level. Short sentences,
  everyday words, no legalese.
- **The rules engine decides, not the LLM.** The LLM extracts facts from images and explains them.
  Eligibility decisions (MEETS / EXEMPT / NEEDS MORE) come only from deterministic rule packs. The LLM
  never produces a verdict.
- **Never submit on the user's behalf.** The app fills and lets the user download; it never sends
  anything to an agency. No email, fax, upload, or submit.
- **Always cite the rule.** Every decision and explanation names the exact statute or source clause it
  came from (e.g. "SSA §1902(xx)(2)(A)(i) — 80 hours of work").
- **"Not an official decision" banner.** Shown persistently on every results screen.
- **Sample documents only in the public demo.** The demo accepts only bundled sample notices and
  proofs; it shows "Do not upload real documents" wherever a camera or file input appears.

## Never invent facts users will act on
Phone numbers, addresses, emails, fax numbers, deadlines and dollar thresholds must come verbatim from
`docs/rules-source.md`. If a value is not there, leave a TODO and ask — do not guess.
