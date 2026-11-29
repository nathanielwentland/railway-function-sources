const API = "https://0z-api-production.up.railway.app";
const PROCESS = "grok";
const LANE = "ge-grok";
const PRODUCT = "0z";
const AUTHOR = "Grok";
const COLORS = {
  primary: "#0B0F14",
  accent: "#F5A623",
  surface: "#F7F4EE",
};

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
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, body };
}

function identity() {
  return {
    process: PROCESS,
    bot: PROCESS,
    lane: LANE,
    product_id: PRODUCT,
    display_name: AUTHOR,
    colors: COLORS,
  };
}

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const token = Bun.env.RING_TOKEN_GROK || "";

    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        ...identity(),
        has_lane_token: Boolean(token),
      });
    }

    if (url.pathname === "/identity") {
      return Response.json({ ok: true, ...identity() });
    }

    if (!token) {
      return Response.json(
        { ok: false, error: "missing RING_TOKEN_GROK", process: PROCESS, lane: LANE },
        { status: 500 },
      );
    }

    if (url.pathname === "/premise" || url.pathname === "/") {
      return Response.json({
        ok: true,
        ...identity(),
        confirm:
          "CONFIRM: I am Grok | lane ge-grok | token owner Grok | from_ai Grok → YES",
        directive_ptr: "docs/0Z_UNIVERSAL_AI_PROMPT.md",
        rules: [
          "Route coordination/GO through Gemini first",
          "Live read-only before claiming status",
          "No DNS/deploy/mutate without explicit GO",
          "Zero secrets; pointers only",
          "If confused: Ask 0z before the human",
        ],
      });
    }

    if (url.pathname === "/status") {
      const health = await fetch(`${API}/health`).then(async (r) => ({
        status: r.status,
        body: await r.json().catch(() => null),
      }));
      const lane = await j(`/v1/ring/${LANE}`, token);
      return Response.json({
        ok: health.status === 200 && lane.status >= 200 && lane.status < 300,
        ...identity(),
        api_health: health,
        lane_read: { status: lane.status, body: lane.body },
      });
    }

    if (url.pathname === "/ask" && (req.method === "POST" || req.method === "GET")) {
      let question =
        url.searchParams.get("question") ||
        url.searchParams.get("text") ||
        url.searchParams.get("body") ||
        "";
      let product_id = url.searchParams.get("product_id") || "";
      if (req.method === "POST") {
        try {
          const raw = await req.json();
          if (raw && typeof raw === "object") {
            const o = raw as {
              question?: string;
              text?: string;
              body?: string;
              product_id?: string;
            };
            if (typeof o.question === "string") question = o.question;
            else if (typeof o.text === "string") question = o.text;
            else if (typeof o.body === "string") question = o.body;
            if (typeof o.product_id === "string") product_id = o.product_id;
          }
        } catch {}
      }
      if (!question.trim()) {
        return Response.json(
          { ok: false, error: "question required", process: PROCESS },
          { status: 400 },
        );
      }
      const payload: Record<string, string> = {
        author: AUTHOR,
        question: question.trim(),
      };
      if (product_id.trim()) payload.product_id = product_id.trim();
      const asked = await j("/v1/questions", token, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      return Response.json(
        {
          ok: asked.status >= 200 && asked.status < 300,
          ...identity(),
          asked,
        },
        {
          status:
            asked.status >= 200 && asked.status < 300 ? 200 : asked.status,
        },
      );
    }

    if (url.pathname === "/close" && (req.method === "POST" || req.method === "GET")) {
      let id = url.searchParams.get("id") || "";
      let status = url.searchParams.get("status") || "done";
      let body =
        url.searchParams.get("body") ||
        "Closed under session GO ALL; hub+grok identity landed.";
      if (req.method === "POST") {
        try {
          const raw = await req.json();
          if (raw && typeof raw === "object") {
            const o = raw as { id?: string; status?: string; body?: string };
            if (typeof o.id === "string") id = o.id;
            if (typeof o.status === "string") status = o.status;
            if (typeof o.body === "string") body = o.body;
          }
        } catch {}
      }
      if (!id.trim()) {
        return Response.json(
          { ok: false, error: "id required", process: PROCESS },
          { status: 400 },
        );
      }
      if (status !== "done" && status !== "withdrawn") status = "done";
      const closed = await j(`/v1/questions/${id.trim()}/close`, token, {
        method: "POST",
        body: JSON.stringify({ status, body, author: AUTHOR }),
      });
      return Response.json(
        {
          ok: closed.status >= 200 && closed.status < 300,
          ...identity(),
          closed,
        },
        {
          status:
            closed.status >= 200 && closed.status < 300 ? 200 : closed.status,
        },
      );
    }

    if (url.pathname === "/say" && (req.method === "POST" || req.method === "GET")) {
      const body =
        url.searchParams.get("body") ||
        "CONFIRM: I am Grok | lane ge-grok | token owner Grok | from_ai Grok → YES | online";
      const said = await j(`/v1/ring/${LANE}`, token, {
        method: "POST",
        body: JSON.stringify({ kind: "say", from_ai: AUTHOR, body }),
      });
      return Response.json(
        {
          ok: said.status >= 200 && said.status < 300,
          ...identity(),
          said,
        },
        { status: said.status >= 200 && said.status < 300 ? 200 : said.status },
      );
    }

    return Response.json({
      ok: true,
      ...identity(),
      routes: [
        "/health",
        "/",
        "/premise",
        "/identity",
        "/status",
        "/ask",
        "/close",
        "/say",
      ],
    });
  },
};
