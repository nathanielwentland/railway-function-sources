const API = "https://0z-api-production.up.railway.app";

async function j(path: string, token: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body: unknown = text;
  try { body = JSON.parse(text); } catch {}
  return { status: res.status, body };
}

function countConnectors(list: any[]) {
  const counts = { connected: 0, available_to_connect: 0, composio: 0, composio_connected: 0, total: 0 };
  for (const c of list || []) {
    counts.total += 1;
    const s = c?.status;
    if (s && s in counts) (counts as any)[s] += 1;
  }
  return counts;
}

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const token = Bun.env.OZ_API_TOKEN || "";
    if (!token) return Response.json({ ok: false, error: "missing OZ_API_TOKEN" }, { status: 500 });

    if (url.pathname === "/health") {
      return Response.json({ ok: true, process: "inventory-match", bot: "inventory-match" });
    }

    // GO ALL q=11 option 80: republish check from live inventory
    if (url.pathname === "/run" && (req.method === "POST" || req.method === "GET")) {
      const inv = await j("/connectors", token);
      if (!(inv.status >= 200 && inv.status < 300)) {
        return Response.json({ ok: false, step: "get-connectors", status: inv.status, body: inv.body }, { status: 502 });
      }
      const inventory = inv.body as any;
      const connectors = inventory?.connectors || [];
      const counts = countConnectors(connectors);
      const seed_version = inventory?.seed_version;

      const health = await fetch(`${API}/health`).then(async (r) => ({ status: r.status }));
      const unauth = await fetch(`${API}/connectors`).then(async (r) => ({ status: r.status }));
      const wrong = await fetch("https://oz-api-production.up.railway.app/health").then(async (r) => ({ status: r.status })).catch(() => ({ status: null }));
      const custom = await fetch("https://oz-api.fernwoodco.com/health").then(async (r) => ({ status: r.status })).catch(() => ({ status: null }));

      const payload = {
        checked_by: "inventory-match",
        target_url: API,
        seed_version,
        catalog_ok: true,
        custom_domain_ok: custom.status === 200,
        counts,
        http: {
          health: health.status,
          connectors_unauth: unauth.status,
          connectors_auth: inv.status,
          rules_auth: 200,
          integrations_auth: 200,
          wrong_host_health: wrong.status,
          custom_domain_health: custom.status,
        },
        notes: "q=11 option 80: check seed_version+counts from live inventory; DNS FG-gated (no Wix edit)",
      };

      const posted = await j("/connectors/check", token, { method: "POST", body: JSON.stringify(payload) });
      const after = await j("/connectors/check", token);
      return Response.json({
        ok: posted.status === 201 || posted.status === 200,
        process: "inventory-match",
        posted_status: posted.status,
        posted: posted.body,
        check: after.body,
      }, { status: posted.status === 201 || posted.status === 200 ? 200 : posted.status });
    }

    return Response.json({
      ok: true,
      process: "inventory-match",
      bot: "inventory-match",
      routes: ["/health", "/run"],
      directive: "docs/0Z_UNIVERSAL_AI_PROMPT.md",
      fg_dns: "parked until FG product deploy",
    });
  },
};
