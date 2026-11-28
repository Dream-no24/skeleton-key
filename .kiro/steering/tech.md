# Tech

## Language
TypeScript throughout. Strict mode. No `any`.

## Hosting
Static web app on **Cloudflare Pages** (HTML/CSS/JS bundle). Serverless logic in **Cloudflare Pages Functions**
(one function for the AI call). Free tier only.

## AI / vision
**Cloudflare Workers AI** binding (`env.AI`). All AI calls go through a swappable `AIProvider` adapter
interface so the underlying model can be changed without touching app code. No API keys stored in the
repo or in source files. Keys belong in Cloudflare dashboard environment variables only.

## Form filling
**pdf-lib** for filling the state's official PDF form fields. The filled form is offered as a client-side
download; no PDF bytes are sent to any third-party service.

## Tests
**Vitest** as the test runner. **fast-check** for property-based tests on every rule function (see
`rules-authoring.md`). Unit tests cover each rule clause; property tests cover the full rule pack.

## MCP server
Built with **@modelcontextprotocol/sdk**. Exposes `check_eligibility`, `explain_notice`, and `fill_form`
tools so any AI assistant can call the engine. Lives in `mcp/`.

## Constraints
- No secrets in the repo (no `.env` files committed, no hardcoded keys or tokens).
- No npm packages that duplicate browser-native APIs (use `fetch`, `URL`, `File`, etc. directly).
- Keep the bundle small: target < 100 kB gzipped for the initial page load.
