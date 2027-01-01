const DEFAULT_HEALTH_URL = "https://voxa-server-g9at.onrender.com/api/health";
const REQUEST_TIMEOUT_MS = 25_000;
const RETRY_DELAY_MS = 3_000;

async function probeOnce(url) {
  const startedAt = Date.now();
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "User-Agent": "voxa-keepalive-worker/1.0",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const latencyMs = Date.now() - startedAt;
  const status = response.status;
  const ok = response.ok;
  // Drain/cancel body stream cleanly without buffering unbounded data
  await response.body?.cancel();
  return { ok, status, latencyMs };
}

async function pingBackend(env, trigger) {
  const target = (env.HEALTH_URL || DEFAULT_HEALTH_URL).trim();
  let attempt = 1;

  while (attempt <= 2) {
    try {
      const result = await probeOnce(target);
      console.log(
        JSON.stringify({
          event: "keepalive_ping",
          trigger,
          attempt,
          target,
          status: result.status,
          ok: result.ok,
          latencyMs: result.latencyMs,
          timestamp: new Date().toISOString(),
        })
      );

      if (result.ok || attempt === 2) {
        return { ...result, attempt, target };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        JSON.stringify({
          event: "keepalive_ping_error",
          trigger,
          attempt,
          target,
          error: message,
          timestamp: new Date().toISOString(),
        })
      );

      if (attempt === 2) {
        return { ok: false, status: 0, latencyMs: 0, attempt, target, error: message };
      }
    }

    attempt += 1;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }

  return { ok: false, status: 0, latencyMs: 0, attempt: 2, target };
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(pingBackend(env, controller.cron || "scheduled"));
  },

  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const result = await pingBackend(env, "http");
    return new Response(
      JSON.stringify({
        service: "voxa-keepalive",
        schedule: "*/10 * * * *",
        ...result,
        timestamp: new Date().toISOString(),
      }),
      {
        status: result.ok ? 200 : 502,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  },
};
