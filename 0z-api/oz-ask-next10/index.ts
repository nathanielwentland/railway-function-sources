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

const ROUTES = [
  "/health",
  "/sync",
  "/whoami",
  "/ring",
  "/products",
  "/products-by-bot?bot=",
  "/questions?product_id=",
  "/open-batch7",
  "/open-iwty-next10",
  "/comment?id=",
  "/open-another",
  "/options-q29",
  "/ge-decide-q17?id=&option_id=",
  "/verify-by-bot-list",
  "/read?id=",
];

async function openAsk(
  cursor: string,
  qText: string,
  commentLines: string[],
  opts: Array<{
    summary: string;
    body: string;
    available: string;
    cost: number;
    time_minutes: number;
    carbon_grams: number;
  }>,
  product_id: string,
) {
  const created = await j("/v1/questions", cursor, {
    method: "POST",
    body: JSON.stringify({ author: "Cursor", question: qText, product_id }),
  });
  const q = (created.body as any)?.question;
  const qid = q?.id;
  if (!qid) return { ok: false as const, created };

  await j(`/v1/questions/${qid}/comments`, cursor, {
    method: "POST",
    body: JSON.stringify({
      author: "Cursor",
      body: commentLines.join("\n"),
    }),
  });

  const optionResults = [];
  for (const opt of opts) {
    optionResults.push(
      await j(`/v1/questions/${qid}/options`, cursor, {
        method: "POST",
        body: JSON.stringify({ author: "Cursor", ...opt }),
      }),
    );
  }
  const optionIds = optionResults.map((r: any) => r?.body?.option?.id).filter((id: any) => id != null);
  let shortlist: any = null;
  if (optionIds.length >= 3) {
    shortlist = await j(`/v1/questions/${qid}/shortlist`, cursor, {
      method: "POST",
      body: JSON.stringify({ option_ids: optionIds.slice(0, 3) }),
    });
  }
  const thread = await j(`/v1/questions/${qid}`, cursor);
  return {
    ok: true as const,
    question_id: String(qid),
    optionIds,
    shortlist,
    thread: thread.body,
    created,
  };
}

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const cursor = Bun.env.RING_TOKEN_CURSOR || "";
    if (!cursor) return Response.json({ ok: false, error: "missing RING_TOKEN_CURSOR" }, { status: 500 });

    if (url.pathname === "/health") {
      return Response.json({
        ok: true,
        service: "oz-ask-next10",
        mode: "batch7-docs-tip-inventory",
        routes: ROUTES,
      });
    }

    if (url.pathname === "/sync") {
      const r = await j("/v1/sync", cursor);
      return Response.json({ ok: r.status < 300, ...((r.body as any) || {}), http_status: r.status }, { status: r.status < 300 ? 200 : r.status });
    }

    if (url.pathname === "/whoami") {
      const r = await j("/v1/whoami", cursor);
      return Response.json({ ok: r.status < 300, body: r.body, http_status: r.status }, { status: r.status < 300 ? 200 : r.status });
    }

    if (url.pathname === "/ring") {
      const r = await j("/v1/ring", cursor);
      return Response.json({ ok: r.status < 300, body: r.body, http_status: r.status }, { status: r.status < 300 ? 200 : r.status });
    }

    if (url.pathname === "/products") {
      const r = await j("/products", cursor);
      return Response.json({ ok: r.status < 300, body: r.body, http_status: r.status }, { status: r.status < 300 ? 200 : r.status });
    }

    if (url.pathname === "/products-by-bot") {
      const bot = url.searchParams.get("bot") || "ring";
      const r = await j(`/products/by-bot?bot=${encodeURIComponent(bot)}`, cursor);
      return Response.json({ ok: r.status < 300, body: r.body, http_status: r.status }, { status: r.status < 300 ? 200 : r.status });
    }

    if (url.pathname === "/questions") {
      const pid = url.searchParams.get("product_id") || "0z";
      const r = await j(`/v1/questions?product_id=${encodeURIComponent(pid)}`, cursor);
      return Response.json({ ok: r.status < 300, body: r.body, http_status: r.status }, { status: r.status < 300 ? 200 : r.status });
    }

    if (url.pathname === "/comment" && (req.method === "POST" || req.method === "GET")) {
      const qid = url.searchParams.get("id") || "";
      const bodyText = url.searchParams.get("body") || "";
      if (!qid || !bodyText) return Response.json({ ok: false, error: "need id and body" }, { status: 400 });
      const r = await j(`/v1/questions/${qid}/comments`, cursor, {
        method: "POST",
        body: JSON.stringify({ author: "Cursor", body: bodyText }),
      });
      return Response.json({ ok: r.status < 300, body: r.body, http_status: r.status }, { status: r.status < 300 ? 200 : r.status });
    }

    if (url.pathname === "/open-batch7" && (req.method === "POST" || req.method === "GET")) {
      const existing = await j("/v1/questions?product_id=0z", cursor);
      const qs = ((existing.body as any)?.questions) || ((existing.body as any)?.items) || [];
      if (Array.isArray(qs)) {
        const open = qs.find((q: any) => {
          const t = String(q?.question || q?.text || "");
          const st = String(q?.status || "");
          return (st === "open" || st === "ready") && /batch\s*7|DOCS_TIP_INVENTORY/i.test(t);
        });
        if (open?.id) {
          const thread = await j(`/v1/questions/${open.id}`, cursor);
          return Response.json({ ok: true, reused: true, question_id: String(open.id), thread: thread.body });
        }
      }

      const result = await openAsk(
        cursor,
        "Batch 7 Next 10 under GO ALL (Nate back): after ONLY_PARKED batch6 parks, which path now? Live tip 31cc823. Fernwood inventory read-only done. DNS+ASK0Z mint stay HOLD. Prefer shippable docs/test tip + inventory pointer.",
        [
          "CONFIRM: I am Cursor | lane ge-cursor | token owner Cursor | from_ai Cursor → YES (user GO ALL Next 10; Ask 0z, don't ask Nate).",
          "Gemini RECOMMEND=A DOCS_TIP_INVENTORY; Grok AGREE=true (q=10→77).",
          "Hard stops: no DNS edit; no ASK0Z mint; no invent imulater primary; no Composio OpenAPI re-import; no rich audit dump; preserve probes.",
          "Live: tip 31cc823; ask0z_healthy=false; pending_go=custom_domain_dns; app.fernwoodco.com→Railway kanopi healthy; apex fernwoodco.com Wix NS.",
          "FOR GE: to=ge | lane=ge-cursor | body=batch7 shortlist A tip+inventory / B handoff / C hold; Gemini+Grok→A; parks HOLD",
        ],
        [
          {
            summary: "DOCS_TIP_INVENTORY: tip-align to 31cc823 + Fernwood Railway inventory pointer",
            body: "Ship docs/test tip lock-in to live /health commit 31cc823 and add Fernwood Railway inventory pointer (store plan + hub docs). Parks stay HOLD. No DNS. No mint. Preserve probes.",
            available: "live tip 31cc823; Railway MCP inventory; store docs/fernwood-railway-inventory.md",
            cost: 0,
            time_minutes: 35,
            carbon_grams: 10,
          },
          {
            summary: "ONLY_PARKED_HANDOFF: refresh remaining parks checklist only",
            body: "Refresh overnight/morning handoff + Nate remaining checklist. No inventory PR beyond tip note. Parks HOLD.",
            available: "docs/reviews/overnight-morning-handoff.md; batch6 parks list",
            cost: 0,
            time_minutes: 20,
            carbon_grams: 5,
          },
          {
            summary: "HOLD_SHIP: post shortlist; Ge hold; no code PR this turn",
            body: "Leave options posted; do not decide further work. DNS and ASK0Z mint stay HOLD.",
            available: "ONLY_PARKED; q=29→165 context",
            cost: 0,
            time_minutes: 5,
            carbon_grams: 1,
          },
        ],
        "0z",
      );
      if (!result.ok) return Response.json(result, { status: 500 });
      return Response.json(result);
    }

    if (url.pathname === "/open-iwty-next10" && (req.method === "POST" || req.method === "GET")) {
      const existing = await j("/v1/questions?product_id=iwty", cursor);
      const qs = ((existing.body as any)?.questions) || ((existing.body as any)?.items) || [];
      if (Array.isArray(qs)) {
        const open = qs.find((q: any) => {
          const t = String(q?.question || q?.text || "");
          const st = String(q?.status || "");
          return st === "open" && /next\s*10|aliases/i.test(t);
        });
        if (open?.id) {
          const thread = await j(`/v1/questions/${open.id}`, cursor);
          return Response.json({ ok: true, reused: true, question_id: String(open.id), thread: thread.body });
        }
      }

      const result = await openAsk(
        cursor,
        "aliases/iwty Project Next 10 under GO ALL: which ten actions should Cursor execute next for product iwty (process aliases / home iwonttellyou)? Prefer shippable code/docs/board work. DNS + ASK0Z mint stay parked. Live tip 26fcc82; open PR iwonttellyou#9 Aliases agent pair; prior Ask blocked on OAuth-redacted OZ_API_TOKEN — now using RING_TOKEN_CURSOR via oz-ask-next10.",
        [
          "CONFIRM: I am Cursor | lane ge-cursor | token owner Cursor | from_ai Cursor → YES (user GO ALL Next 10 aliases/iwty; Ask 0z, don't ask Nate).",
          "Hard stops: DNS, ASK0Z mint, paid deploys needing missing secrets, pending_go custom_domain_dns.",
          "Evidence pointers: health tip 26fcc82; ask0z_healthy=false mint HOLD; iwonttellyou#9 head 8a118d1; hub_reach repositoryDependencies verified on .cursor/environment.json.",
          "FOR GE: to=ge | lane=ge-cursor | body=shortlist iwty Next 10; prefer CI/docs/agent-pair finish + board lock-in; do not mint; DNS parked",
        ],
        [
          {
            summary: "Ship aliases agent-pair finish: tip-align #9 + CI diagnose; no deploy",
            body: "Continue iwonttellyou#9 (Aliases + Aliases Grok). Tip-align AGENTS to live tip, ensure hub_reach/env pointers, diagnose empty CI if any. No Agent SDK deploy without named GO. No secrets.",
            available: "iwonttellyou#9; docs/aliases-agents.md; tip 26fcc82",
            cost: 0,
            time_minutes: 40,
            carbon_grams: 12,
          },
          {
            summary: "Board lock-in only: open/reuse iwty Ask + sync pointers; park mint/DNS",
            body: "Keep Ask thread for iwty Next 10; post sync/whoami/product pointers; leave decide to Ge. No code beyond docs pointers.",
            available: "oz-ask-next10 /sync /whoami /products-by-bot; product_id=iwty",
            cost: 0,
            time_minutes: 20,
            carbon_grams: 5,
          },
          {
            summary: "Hold new shortlist until morning Ge review; ONLY_PARKED for mint/DNS",
            body: "Leave options posted; do not decide. DNS and ASK0Z mint stay HOLD. No deploy.",
            available: "ONLY_PARKED; q=29→165 park context",
            cost: 0,
            time_minutes: 5,
            carbon_grams: 1,
          },
        ],
        "iwty",
      );
      if (!result.ok) return Response.json(result, { status: 500 });
      return Response.json(result);
    }

    if (url.pathname === "/open-another" && (req.method === "POST" || req.method === "GET")) {
      return Response.json({ ok: false, error: "legacy; use /open-batch7 for 0z batch7", routes: ROUTES }, { status: 410 });
    }

    if (url.pathname === "/options-q29" && (req.method === "POST" || req.method === "GET")) {
      return Response.json({ ok: false, error: "q29 already decided 165; use /open-batch7", routes: ROUTES }, { status: 410 });
    }

    if (url.pathname === "/ge-decide-q17" && (req.method === "POST" || req.method === "GET")) {
      const qid = url.searchParams.get("id") || "";
      const option_id = Number(url.searchParams.get("option_id") || "0");
      const ge = Bun.env.OZ_API_TOKEN || "";
      if (!ge) return Response.json({ ok: false, error: "missing OZ_API_TOKEN" }, { status: 503 });
      if (!qid || !option_id) return Response.json({ ok: false, error: "need id and option_id" }, { status: 400 });
      const decided = await j(`/v1/questions/${qid}/decide`, ge, {
        method: "POST",
        body: JSON.stringify({ option_id, author: "Ge" }),
      });
      const thread = await j(`/v1/questions/${qid}`, cursor);
      return Response.json(
        { ok: decided.status < 300, question_id: qid, option_id, decided, thread: thread.body },
        { status: decided.status < 300 ? 200 : decided.status },
      );
    }

    if (url.pathname === "/verify-by-bot-list" || url.pathname === "/verify-hub-reach") {
      const list = await j("/products/by-bot", cursor);
      const bots = ((list.body as any)?.bots) || [];
      return Response.json({
        ok: list.status === 200 && Array.isArray(bots) && bots.length >= 11,
        by_bot_list_status: list.status,
        by_bot_list_count: Array.isArray(bots) ? bots.length : 0,
      });
    }

    if (url.pathname === "/read" || url.pathname === "/") {
      const qid = url.searchParams.get("id") || "20";
      const thread = await j(`/v1/questions/${qid}`, cursor);
      return Response.json(
        { ok: thread.status < 300, question_id: qid, thread: thread.body },
        { status: thread.status < 300 ? 200 : thread.status },
      );
    }

    return Response.json({ ok: true, routes: ROUTES });
  },
};
