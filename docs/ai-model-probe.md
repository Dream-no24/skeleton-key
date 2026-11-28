# Workers AI vision model probe (2026-11-29, test deployment, sample documents only)

Called through the Pages `AI` binding (no API keys) from a temporary `/__probe` route.

| Model | Pay stub → JSON | Notice → plain-language JSON | Latency | Notes |
|---|---|---|---|---|
| @cf/mistralai/mistral-small-3.1-24b-instruct | correct (employer, period, 44.00 h, $506.00, $11.50) | correct (deadline 2026-12-24, case ID, Louisiana, 5 routes), plain words | ~3.3 s | **chosen** |
| @cf/meta/llama-4-scout-17b-16e-instruct | correct | correct but less plain | ~11-12 s | fallback |
| @cf/meta/llama-3.2-11b-vision-instruct | — | — | — | needs one-time license "agree" prompt |
| @cf/google/gemma-3-12b-it | — | — | — | not allowed on this account |

Findings for the adapter (engine/extractor/workers-ai.ts):
- Use the chat `messages` format with an `image_url` data URL, not `{prompt, image}`.
- Responses arrive as `choices[0].message.content` and often wrap JSON in ``` fences → strip before `JSON.parse`.
