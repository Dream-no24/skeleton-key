import { onRequestPost } from "../apps/medicaid-work/functions/ai.ts";
export default {
  async fetch(request: Request, env: any, ctx: any): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/ai" && request.method === "POST") {
      const res = await onRequestPost({ request, env } as any);
      const h = new Headers(res.headers); h.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(res.body, { status: res.status, headers: h });
    }
    if (url.pathname === "/__probe" && request.method === "POST") {
      // temporary diagnostic for choosing a Workers AI vision model (removed after testing)
      const b: any = await request.json();
      try { const out = await env.AI.run(b.model, b.input); return Response.json({ ok: true, out }); }
      catch (e: any) { return Response.json({ ok: false, error: String(e && e.message || e) }); }
    }
    const res = await env.ASSETS.fetch(request);
    const h = new Headers(res.headers); h.set("X-Robots-Tag", "noindex, nofollow");
    return new Response(res.body, { status: res.status, headers: h });
  },
};
