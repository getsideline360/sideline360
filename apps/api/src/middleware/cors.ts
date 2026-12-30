import type { MiddlewareHandler } from "hono";

/** Browser request headers the web client sends (Authorization, JSON bodies, idempotent writes). */
export const CORS_ALLOW_HEADERS = "Authorization, Content-Type, Idempotency-Key";
/** Methods the API routes use, plus OPTIONS for preflight. */
export const CORS_ALLOW_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
export const CORS_MAX_AGE = "600";

function isPreflight(
  method: string,
  origin: string | undefined,
  requestMethod: string | undefined,
): boolean {
  return (
    method === "OPTIONS" &&
    origin !== undefined &&
    origin !== "" &&
    requestMethod !== undefined &&
    requestMethod !== ""
  );
}

/**
 * CORS for listed browser origins. Not authentication: a listed origin only lets the browser read the
 * response. Preflight is OPTIONS with both Origin and Access-Control-Request-Method; those never reach
 * auth. Any other OPTIONS goes through the normal pipeline. Credentials stay off. Never sends
 * Access-Control-Expose-Headers (the web client cannot read Retry-After or X-Request-Id cross-origin).
 */
export function cors(webOrigins: readonly string[]): MiddlewareHandler {
  const allowed = new Set(webOrigins);
  return async (c, next) => {
    const origin = c.req.header("origin");
    const requestMethod = c.req.header("access-control-request-method");

    if (isPreflight(c.req.method, origin, requestMethod)) {
      const headers = new Headers({ Vary: "Origin" });
      if (origin !== undefined && allowed.has(origin)) {
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Allow-Methods", CORS_ALLOW_METHODS);
        headers.set("Access-Control-Allow-Headers", CORS_ALLOW_HEADERS);
        headers.set("Access-Control-Max-Age", CORS_MAX_AGE);
      }
      return new Response(null, { status: 204, headers });
    }

    await next();
    if (origin !== undefined && origin !== "" && allowed.has(origin)) {
      c.header("Access-Control-Allow-Origin", origin);
      c.header("Vary", "Origin", { append: true });
    }
  };
}
