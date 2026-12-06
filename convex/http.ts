import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
    },
  });
}

const handleCorsPreflight = httpAction(async () => {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
});

// Log an envelope open event
http.route({
  path: "/api/open",
  method: "OPTIONS",
  handler: handleCorsPreflight,
});

http.route({
  path: "/api/open",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let referrer: string | undefined;
    try {
      const payload = (await request.json()) as { referrer?: unknown };
      if (typeof payload?.referrer === "string" && payload.referrer.trim()) {
        referrer = payload.referrer.trim();
      }
    } catch {
      // Optional JSON body
    }

    const userAgent = request.headers.get("user-agent") ?? undefined;
    const stats = await ctx.runMutation(api.letter.recordOpen, {
      userAgent,
      referrer,
    });

    return jsonResponse(stats, 201);
  }),
});

// Inspect envelope open stats
http.route({
  path: "/api/stats",
  method: "OPTIONS",
  handler: handleCorsPreflight,
});

http.route({
  path: "/api/stats",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const stats = await ctx.runQuery(api.letter.getOpenStats, {});
    return jsonResponse(stats, 200);
  }),
});

// Read & submit replies from inside the letter
http.route({
  path: "/api/replies",
  method: "OPTIONS",
  handler: handleCorsPreflight,
});

http.route({
  path: "/api/replies",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const replies = await ctx.runQuery(api.letter.listReplies, {});
    return jsonResponse({ replies }, 200);
  }),
});

http.route({
  path: "/api/replies",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let body: { authorName?: unknown; message?: unknown };
    try {
      body = (await request.json()) as { authorName?: unknown; message?: unknown };
    } catch {
      return jsonResponse({ error: "Invalid JSON payload." }, 400);
    }

    if (typeof body.message !== "string" || !body.message.trim()) {
      return jsonResponse({ error: "Please write a note before sending." }, 400);
    }

    const authorName =
      typeof body.authorName === "string" ? body.authorName : "Daniel";

    try {
      const reply = await ctx.runMutation(api.letter.submitReply, {
        authorName,
        message: body.message,
      });
      return jsonResponse({ reply }, 201);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Could not save reply.";
      return jsonResponse({ error: errorMessage }, 400);
    }
  }),
});

export default http;
