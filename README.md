# 🗝 Skeleton Key — snap the letter, keep your coverage

Kiroween 2026 entry, built with **Kiro** (CLI, spec-driven). A notice-to-done engine: snap a Medicaid notice and your proof
(pay stubs, school or volunteer letters) → plain-language explanation → a deterministic rules engine decides
MEETS / EXEMPT / NEEDS MORE with the cited law → the state's real form filled (Louisiana) → every way to send it + calendar reminders.

**Live demos (sample documents only — do not upload real documents):**
- App 1, Medicaid work requirements: https://skeleton-key-64j.pages.dev
- App 2, SNAP ABAWD time limit: https://skeleton-key-snap.pages.dev
Not an official decision. It never submits anything for you.

## Why
By 2027-01-01, 43 states and Washington, D.C. require Medicaid expansion adults to show 80 hours/month of work or an exemption.
In Nebraska, 92% of coverage losses at renewal were people who did not answer a verification request (KFF, Sep 2026).

## Repo map
- `engine/` — the skeleton: extractor (Workers AI adapter), rules (`medicaid-ce` 25 cited clauses; `snap-abawd` cited clauses + 36-month tracker), form filling (pdf-lib), routes, reminders (.ics)
- `apps/medicaid-work/` — mobile web app + one Cloudflare Pages Function (`/ai`, Workers AI binding — no API keys)
- `apps/snap-abawd/` — second app on the same skeleton (SNAP 3-in-36 time limit tracker)
- `mcp/` — MCP server exposing `check_eligibility`, `explain_notice`, `fill_form`
- `.kiro/` — steering, specs (requirements → design → 52 tasks), hooks
- `docs/` — rules source & citation map, build log (what the author did by hand), raw Kiro CLI logs, model probe
- `samples/` — fictional, watermarked SAMPLE documents

## Run
```bash
npm install
npm test            # vitest + fast-check property tests
npm run build       # builds apps/medicaid-work/dist
npm run build:snap  # builds apps/snap-abawd/dist
npm run build:mcp && npm run start:mcp
```

## License
MIT
