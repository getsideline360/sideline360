import { defineConfig } from "@playwright/test";

const port = 3010;

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: `pnpm build && pnpm exec next start --port ${port}`,
    url: `http://127.0.0.1:${port}/sign-in`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
