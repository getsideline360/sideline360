import { expect, type Page, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

async function stackUp() {
  try {
    const health = await fetch(`${API_BASE}/healthz`);
    const mail = await fetch(`${MAILPIT}/api/v1/messages?limit=1`);
    return health.ok && mail.ok;
  } catch {
    return false;
  }
}

async function mailFor(email: string): Promise<{ ID: string; Created?: string }[]> {
  const list = (await fetch(`${MAILPIT}/api/v1/messages?limit=200`).then((r) => r.json())) as {
    messages?: { ID: string; Created?: string; To: { Address: string }[] }[];
  };
  return (list.messages ?? []).filter((m) =>
    m.To.some((t) => t.Address.toLowerCase() === email.toLowerCase()),
  );
}

/** Local Supabase allows one sign-in email per address each minute. */
async function waitForSendWindow(email: string) {
  const newest = (await mailFor(email))[0];
  if (!newest?.Created) return;
  const wait = Date.parse(newest.Created) + 61_000 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

async function latestCode(email: string, previousId: string | null): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const mine = await mailFor(email);
    const newest = mine[0]?.ID ?? null;
    if (newest && newest !== previousId) {
      const body = (await fetch(`${MAILPIT}/api/v1/message/${newest}`).then((r) => r.json())) as {
        HTML?: string;
        Text?: string;
      };
      const text = `${body.Text ?? ""} ${body.HTML ?? ""}`;
      const match = text.match(/\b(\d{6})\b/);
      if (match?.[1]) return match[1];
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("sign-in code did not arrive");
}

async function fillCode(page: Page, code: string) {
  const first = page.getByLabel("Digit 1 of 6");
  await first.click();
  await first.fill(code);
}

test("sign-in page renders on the server", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("button", { name: /send code/i })).toBeVisible();
});

test("an invalid email stays on the email step", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("admin@oakridgeyouth");
  await page.getByRole("button", { name: /send code/i }).click();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
});

test("wrong email returns to the email step with the address kept", async ({ page }) => {
  test.setTimeout(90_000);
  test.skip(!(await stackUp()), "local API and Mailpit must be running");
  await waitForSendWindow(ADMIN_EMAIL);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByRole("button", { name: /send code/i }).click();
  await expect(page.getByLabel("Digit 1 of 6")).toBeVisible();
  await page.getByRole("button", { name: /wrong email/i }).click();
  await expect(page.getByLabel("Email")).toHaveValue(ADMIN_EMAIL);
});

test("lockout resend during the cooldown shows the send-limit wait", async ({ page }) => {
  let otpCalls = 0;
  await page.route("**/auth/v1/otp**", async (route) => {
    otpCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
  await page.route("**/auth/v1/verify**", async (route) => {
    await route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({
        code: 429,
        error_code: "over_request_rate_limit",
        msg: "Too many requests",
      }),
    });
  });
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("admin@oakridgeyouth.org");
  await page.getByRole("button", { name: /send code/i }).click();
  await expect(page.getByLabel("Digit 1 of 6")).toBeVisible();
  await fillCode(page, "482961");
  await page.getByRole("button", { name: /^verify$/i }).click();
  await expect(page.getByText("Too many tries. Try again later or send a new code.")).toBeVisible();
  const sendsBeforeResend = otpCalls;
  const resend = page.getByRole("button", { name: /send a new code/i });
  await expect(resend).toBeEnabled();
  await resend.click();
  await expect(page.getByText("Too many codes sent")).toBeVisible();
  await expect(page.getByText(/remaining/)).toBeVisible();
  await expect(page.getByText("Too many tries. Try again later or send a new code.")).toBeVisible();
  await expect(resend).toBeEnabled();
  expect(otpCalls).toBe(sendsBeforeResend);
});

test("an Org Admin can sign in with the emailed code", async ({ page }) => {
  test.setTimeout(90_000);
  test.skip(!(await stackUp()), "local API and Mailpit must be running");
  await waitForSendWindow(ADMIN_EMAIL);
  const previousId = (await mailFor(ADMIN_EMAIL))[0]?.ID ?? null;
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByRole("button", { name: /send code/i }).click();
  const code = await latestCode(ADMIN_EMAIL, previousId);
  await fillCode(page, code);
  await page.getByRole("button", { name: /^verify$/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
  await expect(page).not.toHaveURL(/\/sign-in/);
});
