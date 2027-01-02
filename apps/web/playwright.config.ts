import { execFileSync } from "node:child_process";
import { defineConfig } from "@playwright/test";

const port = 3010;

function localPublicEnv(): { url: string; key: string; api: string } {
  const api = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL,
      key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      api,
    };
  }
  try {
    const raw = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
      encoding: "utf8",
      cwd: "../..",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const status = JSON.parse(raw) as {
      API_URL?: string;
      PUBLISHABLE_KEY?: string;
      ANON_KEY?: string;
    };
    return {
      url: status.API_URL ?? "http://127.0.0.1:54321",
      key: status.PUBLISHABLE_KEY ?? status.ANON_KEY ?? "",
      api,
    };
  } catch {
    return { url: "", key: "", api };
  }
}

const local = localPublicEnv();

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 180_000,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: `pnpm build && pnpm exec next start --port ${port}`,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: local.url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.key,
      NEXT_PUBLIC_API_BASE_URL: local.api,
    },
    url: `http://127.0.0.1:${port}/sign-in`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
