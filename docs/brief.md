# Product brief (DRAFT, candidate #1 — not confirmed by the owner yet)

Working title: **Hanja Séance** (old-document reader). Category: Resurrection.

## Problem
Millions of Korean families keep documents they can no longer read: genealogy books (jokbo),
letters, land deeds and newspapers written in mixed Hanja–Hangul, top-to-bottom, right-to-left,
often with obsolete letters (e.g. arae-a "ᆞ"). Younger Koreans and overseas Korean descendants
cannot read them; historians and students spend hours with dictionaries.

## Users
1. Families holding a jokbo or old letters (incl. 2nd/3rd-generation Korean diaspora reading in English).
2. History / Korean-studies students working with pre-1950 newspapers.

## Core flow (MVP for 5 days)
1. Upload or photograph a page (or pick a bundled public-domain sample, e.g. 1908 Hwangseong Sinmun).
2. The "séance": the page is read column by column in correct vertical order, each column lighting up.
3. Every Hanja is tappable: Korean reading, meaning, modern word.
4. Side-by-side output: original transcription → modern Korean → English.
5. Uncertain characters are marked, never silently guessed; the user can correct them.
6. Genealogy mode: names/relations from a jokbo page become an interactive family tree.

## Constraints
- Static web app + one serverless function as AI proxy (no user accounts, no database).
- Only public-domain samples in the repo and demo (pre-1910 newspapers, Wikimedia Commons).
- Accessible, mobile-friendly, English UI with Korean content.

## Built with Kiro (plan)
Specs per pipeline stage, steering docs for product/tech/structure and transcription rules,
hooks for output-schema validation and tests on save, property-based tests for reading order and
family-tree consistency, MCP for dictionary/document lookup.
