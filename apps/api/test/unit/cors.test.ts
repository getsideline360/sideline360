/**
 * Browser CORS for listed WEB_ORIGINS. CORS is not auth: preflight never reaches auth; a real
 * request without a token is still 401. Unlisted origins get no Access-Control-* headers.
 */
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { loadConfig } from "../../src/config.js";
import type { ChatLive } from "../../src/live/chat-live.js";
import { CORS_ALLOW_HEADERS, CORS_ALLOW_METHODS, CORS_MAX_AGE } from "../../src/middleware/cors.js";
import { createLogger } from "../../src/middleware/logging.js";
import { createRateLimiter } from "../../src/middleware/rate-limit.js";

const LISTED = "https://web.example.invalid";

const noChatLive: ChatLive = {
  open: () => ({ onMessage: async () => {}, onClose: async () => {} }),
  onNotify: () => {},
  stop: async () => {},
  size: () => 0,
};

const baseEnv: Record<string, string> = {
  NODE_ENV: "test",
  DATABASE_URL: "postgres://api_service:x@127.0.0.1:54322/postgres",
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_SECRET_KEY: "sb_secret_x",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
  LINKS_HOST: "links.example.invalid",
  APP_SCHEME: "sportsmgmt",
  APP_DISPLAY_NAME: "Sports",
  APPLE_TEAM_ID: "ABCDE12345",
  IOS_BUNDLE_ID: "com.example.sportsmgmt",
  ANDROID_PACKAGE: "com.example.sportsmgmt",
  ANDROID_SHA256_FINGERPRINTS: "00:11:22",
  PUSH_SENDER: "fake",
};

function accessControlNames(res: Response): string[] {
  return [...res.headers.keys()].filter((name) => name.toLowerCase().startsWith("access-control-"));
}

function appWith(webOrigins: string | undefined, hooks?: { jwt?: () => void; sql?: () => void }) {
  const config = loadConfig({
    ...baseEnv,
    ...(webOrigins === undefined ? {} : { WEB_ORIGINS: webOrigins }),
  });
  return createApp({
    config,
    sql: new Proxy(() => undefined, {
      apply: () => {
        hooks?.sql?.();
        throw new Error("this request must not touch the database");
      },
    }) as never,
    verifyJwt: async () => {
      hooks?.jwt?.();
      throw new Error("this request must not verify a token");
    },
    limiter: createRateLimiter(),
    authAdmin: {} as never,
    kickDispatcher: () => {},
    logWrite: () => {},
    logger: createLogger({ write: () => {} }, "silent"),
    chatLive: noChatLive,
    payments: null,
  });
}

function preflight(origin: string, extra?: Record<string, string>) {
  return {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "GET",
      "Access-Control-Request-Headers": "authorization,content-type",
      ...extra,
    },
  };
}

describe("WEB_ORIGINS config", () => {
  it("unset or empty means no origins; trim and drop empty entries; trailing slash normalizes", () => {
    expect(loadConfig(baseEnv).webOrigins).toEqual([]);
    expect(loadConfig({ ...baseEnv, WEB_ORIGINS: "" }).webOrigins).toEqual([]);
    expect(loadConfig({ ...baseEnv, WEB_ORIGINS: "  ,  " }).webOrigins).toEqual([]);
    expect(
      loadConfig({
        ...baseEnv,
        WEB_ORIGINS: ` ${LISTED}/ , http://localhost:3000 `,
      }).webOrigins,
    ).toEqual([LISTED, "http://localhost:3000"]);
  });

  it("rejects *, wildcards, origins with paths, and http:// in production, without printing values", () => {
    const messageOf = (env: Record<string, string>) => {
      try {
        loadConfig(env);
      } catch (e) {
        return String((e as Error).message);
      }
      throw new Error("loadConfig did not throw");
    };
    for (const value of ["*", "https://*.example.invalid", `${LISTED}/app`]) {
      const msg = messageOf({ ...baseEnv, WEB_ORIGINS: value });
      expect(msg).toContain("WEB_ORIGINS");
      expect(msg).not.toContain(value);
    }
    const prod = {
      NODE_ENV: "production",
      DATABASE_URL: "postgres://api_service:pw@db.example.invalid:5432/postgres",
      SUPABASE_URL: "https://abc.supabase.example.invalid",
      SUPABASE_SECRET_KEY: "sb_secret_FAKE_for_tests",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key",
      LINKS_HOST: "sm-staging.fly.example.invalid",
      LINKS_FORM: "https",
      APP_SCHEME: "sportsmgmt",
      APP_DISPLAY_NAME: "Sideline360 Beta",
      APPLE_TEAM_ID: "ABCDE12345",
      IOS_BUNDLE_ID: "com.sideline360.app.beta",
      ANDROID_PACKAGE: "com.sideline360.app.beta",
      ANDROID_SHA256_FINGERPRINTS: "00:11:22",
      STRIPE_MODE: "stripe",
      STRIPE_SECRET_KEY: "sk_test_FAKE_staging_1",
      STRIPE_PUBLISHABLE_KEY: "pk_test_FAKE_staging_1",
      STRIPE_WEBHOOK_SECRET: "whsec_FAKE_payments",
      STRIPE_ACCOUNTS_WEBHOOK_SECRET: "whsec_FAKE_accounts",
      PUSH_SENDER: "fake",
      DEPLOY_ENV: "staging",
    };
    const http = "http://web.example.invalid";
    const msg = messageOf({ ...prod, WEB_ORIGINS: http });
    expect(msg).toContain("WEB_ORIGINS");
    expect(msg).not.toContain(http);
    expect(loadConfig({ ...prod, WEB_ORIGINS: LISTED }).webOrigins).toEqual([LISTED]);
  });
});

describe("CORS middleware", () => {
  it("(a) a listed origin preflight is 204 with the allow headers and no credentials or expose headers", async () => {
    let jwt = 0;
    let sql = 0;
    const app = appWith(LISTED, {
      jwt: () => {
        jwt += 1;
      },
      sql: () => {
        sql += 1;
      },
    });
    const res = await app.request("/v1/me", preflight(LISTED));
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(LISTED);
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe(CORS_ALLOW_HEADERS);
    expect(res.headers.get("Access-Control-Allow-Methods")).toBe(CORS_ALLOW_METHODS);
    expect(res.headers.get("Access-Control-Max-Age")).toBe(CORS_MAX_AGE);
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
    expect(res.headers.get("Access-Control-Expose-Headers")).toBeNull();
    expect(res.headers.get("Vary")).toMatch(/Origin/i);
    expect(jwt).toBe(0);
    expect(sql).toBe(0);
  });

  it("(b) a GET from a listed origin carries Access-Control-Allow-Origin and no expose headers", async () => {
    const app = appWith(LISTED);
    const res = await app.request("/v1/me", { headers: { Origin: LISTED } });
    expect(res.status).toBe(401);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(LISTED);
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
    expect(res.headers.get("Access-Control-Expose-Headers")).toBeNull();
  });

  it("(c) unlisted origins, including look-alikes, get no Access-Control-* headers", async () => {
    const app = appWith(LISTED);
    const lookalikes = [
      `${LISTED}.evil.com`,
      "http://web.example.invalid",
      "https://web.example.invalid:444",
    ];
    for (const origin of lookalikes) {
      const pre = await app.request("/v1/me", preflight(origin));
      expect(pre.status).toBe(204);
      expect(await pre.text()).toBe("");
      expect(accessControlNames(pre)).toEqual([]);
      expect(pre.headers.get("Access-Control-Expose-Headers")).toBeNull();

      const get = await app.request("/v1/me", { headers: { Origin: origin } });
      expect(get.status).toBe(401);
      expect(accessControlNames(get)).toEqual([]);
      expect(get.headers.get("Access-Control-Expose-Headers")).toBeNull();
    }
  });

  it("(c) an unlisted-origin preflight is 204 and never reaches auth or the routes", async () => {
    let jwt = 0;
    let sql = 0;
    const app = appWith(LISTED, {
      jwt: () => {
        jwt += 1;
      },
      sql: () => {
        sql += 1;
      },
    });
    const res = await app.request("/v1/me", preflight(`${LISTED}.evil.com`));
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(accessControlNames(res)).toEqual([]);
    expect(jwt).toBe(0);
    expect(sql).toBe(0);
  });

  it("(d) empty WEB_ORIGINS sends no Access-Control-* headers", async () => {
    const app = appWith(undefined);
    const pre = await app.request("/v1/me", preflight(LISTED));
    expect(pre.status).toBe(204);
    expect(accessControlNames(pre)).toEqual([]);
    const get = await app.request("/v1/me", { headers: { Origin: LISTED } });
    expect(get.status).toBe(401);
    expect(accessControlNames(get)).toEqual([]);
    expect(get.headers.get("Access-Control-Expose-Headers")).toBeNull();
  });

  it("(f) a listed preflight is not blocked by auth; a GET without a token is still 401", async () => {
    const app = appWith(LISTED);
    const pre = await app.request("/v1/me", preflight(LISTED));
    expect(pre.status).toBe(204);
    const get = await app.request("/v1/me", { headers: { Origin: LISTED } });
    expect(get.status).toBe(401);
  });

  it("OPTIONS missing Origin or Access-Control-Request-Method goes through the normal pipeline", async () => {
    const app = appWith(LISTED);
    const noOrigin = await app.request("/v1/me", {
      method: "OPTIONS",
      headers: { "Access-Control-Request-Method": "GET" },
    });
    expect(noOrigin.status).toBe(401);
    expect(accessControlNames(noOrigin)).toEqual([]);

    const noMethod = await app.request("/v1/me", {
      method: "OPTIONS",
      headers: { Origin: LISTED },
    });
    expect(noMethod.status).toBe(401);
    // Not a preflight: listed origin still gets ACAO on the actual pipeline response.
    expect(noMethod.headers.get("Access-Control-Allow-Origin")).toBe(LISTED);
    expect(noMethod.headers.get("Access-Control-Expose-Headers")).toBeNull();
  });
});
