const PROCESS = "hub";
const PRODUCT = "kanopi";
const OZ = "https://0z-api-production.up.railway.app";
const HOME = "0z-api";
const COLORS = {
  primary: "#1B4D3E",
  accent: "#3D8B6E",
  surface: "#F3F7F4",
};

function identity() {
  return {
    process: PROCESS,
    bot: PROCESS,
    product: PRODUCT,
    product_id: PRODUCT,
    display_name: "Hub",
    colors: COLORS,
    available_from: "default",
    home_project_primary: "kanopi-test",
    home_project_default_mirror: HOME,
    oz: OZ,
  };
}

Bun.serve({
  port: Number(Bun.env.PORT || 3000),
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/health") {
      return Response.json({ ok: true, ...identity() });
    }
    if (u.pathname === "/identity") {
      return Response.json({ ok: true, ...identity() });
    }
    if (u.pathname === "/read" || u.pathname === "/") {
      const h = await fetch(`${OZ}/health`)
        .then((r) => r.json())
        .catch((e) => ({ ok: false, error: String(e) }));
      return Response.json({
        ok: true,
        ...identity(),
        rules: {
          universal:
            "https://github.com/nathanielwentland/0z-api/blob/main/docs/0Z_UNIVERSAL_AI_PROMPT.md",
          fg: "https://github.com/nathanielwentland/0z-api/blob/main/docs/fg-domain-transition.md",
          skill: "skills/hub/SKILL.md",
          gemini_first: true,
          ask0z_before_human: true,
          fg_product_id: "kanopi",
          fg_ask: "q=12 option 92",
        },
        oz_health: h,
        parked: { dns: true, fg_apex: "after_kanopi_deploy" },
      });
    }
    return Response.json(
      { ok: false, error: "not_found", process: PROCESS },
      { status: 404 },
    );
  },
});
console.log(`${PROCESS} (default mirror) listening`);
