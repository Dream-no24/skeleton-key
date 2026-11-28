# Structure

## Monorepo layout

```
repo/
├── engine/              # Shared skeleton — no app-specific code
│   ├── rules/           # Rule packs: data + pure functions, one directory per program
│   │   ├── medicaid-ce/ # Medicaid community engagement (P.L. 119-21 §71119)
│   │   └── snap-abawd/  # SNAP ABAWD time limit (FNA §6(o))
│   ├── extractor/       # LLM calls: notice reading, proof fact extraction
│   ├── form/            # PDF form filling via pdf-lib
│   ├── routes/          # Submission routes per state (online, email, fax, mail, in-person)
│   └── reminders/       # .ics calendar reminder generation
│
├── apps/
│   ├── medicaid-work/   # Cloudflare Pages app — Medicaid community engagement
│   └── snap-abawd/      # Cloudflare Pages app — SNAP ABAWD 3-month tracker
│
├── mcp/                 # MCP server (@modelcontextprotocol/sdk)
│   └── index.ts         # Exposes check_eligibility, explain_notice, fill_form
│
└── docs/                # Design notes, source documents, brief
```

## Key design constraints

- `engine/` has no dependency on any app or on the MCP server. Apps and MCP import from `engine/`.
- Rule packs are **data + pure functions**. A rule pack exports a `RulePack` object (metadata, clauses
  as data) and an `evaluate(facts): Decision` pure function. No side effects, no I/O.
- The extractor (LLM) and the evaluator (rules engine) are separate modules with a typed `Facts`
  interface as the boundary. The LLM populates `Facts`; `evaluate` reads `Facts`. They never share
  mutable state.
- Each Cloudflare Pages app has exactly one Pages Function (`functions/ai.ts`) for the AI binding.
  Everything else is static.
