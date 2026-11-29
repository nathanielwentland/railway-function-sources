const API = "https://0z-api-production.up.railway.app";
const PROCESS = "ring";
const PRODUCT = "0z";

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true, process: PROCESS, bot: PROCESS, product_id: PRODUCT });
    }
    const token = Bun.env.OZ_API_TOKEN || Bun.env.RING_TOKEN_CURSOR || "";
    let live: unknown = null;
    if (token && (url.pathname === "/" || url.pathname === "/status")) {
      try {
        const res = await fetch(`${API}/health`);
        live = await res.json();
      } catch (e) {
        live = { ok: false };
      }
    }
    return Response.json({
      ok: true,
      process: PROCESS,
      bot: PROCESS,
      product_id: PRODUCT,
      home_project: "nathanielwentland/0z-api",
      directive_ptr: "docs/0Z_UNIVERSAL_AI_PROMPT.md",
      fg_domain_gate: "docs/fg-domain-transition.md",
      rules: [
        "Route coordination/GO through Gemini first",
        "Live read-only before claiming status",
        "No DNS/deploy/mutate without explicit GO",
        "Zero secrets; pointers only",
        "If confused: Ask 0z before the human",
      ],
      live_health: live,
    });
  },
};
