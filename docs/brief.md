# Product brief — "Notice to Done" (working title)

Kiroween 2026 entry. Target category: Skeleton Crew (one notice engine + two apps). Fallback: Frankenstein (single Medicaid app).

## Problem
By 2027-01-01, 43 states and Washington, D.C. must condition Medicaid expansion coverage on "community engagement"
(work requirements). CBO estimated 18.5M people/year subject to it (KFF). In Nebraska, the first state
to enforce, 92% of people who lost coverage at renewal did not respond to a verification request (KFF, Sept 2026).
Notices are written at a 14th-grade reading level (MACPAC, Oct 2026). During the 2023-24 Medicaid unwinding,
69% of the 25M disenrollments were for paperwork/procedural reasons (KFF). SNAP work rules expanded on
2025-11-01 and participation drops already exceed CBO estimates (CBPP, Nov 2026).
People lose health coverage and food assistance not because they don't work, but because of paperwork.

## Users
Low-income adults (19–64) on Medicaid expansion / SNAP. 34% of US adults in households under $30K are
smartphone-dependent (no home broadband) (Pew 2025) → mobile web, camera-first, no app install, no account.

## Core flow (Medicaid app, MVP)
1. Snap the mailed notice → plain-language explanation (what they want, by when, case ID, how to respond).
2. Snap proof (pay stub / school schedule / volunteer letter) → extract dates, hours, pay.
3. A deterministic rules engine (not the LLM) decides per month: MEETS / EXEMPT / NEEDS MORE, with cited reasons.
4. Fill the state's official form (Louisiana verification form PDF; Nebraska declaration) → download.
5. Show every submission route for that state (online, email, fax, mail, in person) + calendar (.ics) reminders
   for the 30-day deadline and the 6-month renewal.
6. Never submits on the user's behalf. Shows "Not an official decision". Public demo uses SAMPLE documents only
   ("Do not upload real documents").

## Reuse (skeleton)
- `engine/`: notice reading → fact extraction → rule-pack evaluation → form filling → routes → reminders.
- Rule packs are data + pure functions with property-based tests (Medicaid community engagement, SNAP ABAWD).
- Exposed as an MCP server so any AI assistant can call `check_eligibility`, `explain_notice`, `fill_form`.
- App 2 (SNAP ABAWD 3-month time-limit tracker) reuses the same engine with a different rule pack.

## Constraints
Static web app + one serverless function (Cloudflare Pages Functions). Vision/LLM via Cloudflare Workers AI
binding (swappable provider adapter; no keys in repo). Free tier only. Solo, ~5 days.
