import { expect, type Page, test } from "@playwright/test";

const ADMIN_EMAIL = process.env.PORTAL_E2E_ADMIN_EMAIL ?? "dana.whitfield@example.com";
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

async function requireStack() {
  try {
    const health = await fetch(`${API_BASE}/healthz`);
    const mail = await fetch(`${MAILPIT}/api/v1/messages?limit=1`);
    test.skip(!health.ok || !mail.ok, "local API and Mailpit must be running");
  } catch {
    test.skip(true, "local API and Mailpit must be running");
  }
}

async function mailFor(email: string): Promise<{ ID: string }[]> {
  const list = (await fetch(`${MAILPIT}/api/v1/messages?limit=200`).then((r) => r.json())) as {
    messages?: { ID: string; To: { Address: string }[] }[];
  };
  return (list.messages ?? []).filter((m) =>
    m.To.some((t) => t.Address.toLowerCase() === email.toLowerCase()),
  );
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

async function signIn(page: Page, email: string) {
  if (!page.url().includes("/sign-in")) {
    await page.goto("/sign-in");
  }
  await page.getByLabel("Email").fill(email);
  const send = page.getByRole("button", { name: /email|code|send/i });
  const codeField = page.getByLabel(/code/i);
  const deadline = Date.now() + 75_000;
  let previousId = (await mailFor(email))[0]?.ID ?? null;
  while (Date.now() < deadline) {
    await send.click();
    try {
      await codeField.waitFor({ state: "visible", timeout: 3_000 });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 5_000));
      previousId = (await mailFor(email))[0]?.ID ?? previousId;
    }
  }
  await expect(codeField).toBeVisible();
  const code = await latestCode(email, previousId);
  await codeField.fill(code);
  await page.getByRole("button", { name: /sign in|continue|verify/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
}

function tinyPdf(): Buffer {
  return Buffer.from(
    "%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\nxref\n0 4\n0000000000 65535 f \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n0\n%%EOF\n",
  );
}

test.beforeEach(async () => {
  await requireStack();
});

test("an Org Admin sets up a season, division cap, fee, questions and waiver", async ({ page }) => {
  test.setTimeout(150_000);
  await signIn(page, ADMIN_EMAIL);
  await page.getByRole("link", { name: "Registrations" }).click();
  await expect(page.getByRole("heading", { name: "Registrations" })).toBeVisible();

  await page.getByRole("button", { name: "New Registration" }).click();
  await expect(page.getByRole("heading", { name: "New Registration" })).toBeVisible();
  await page.getByLabel("Create a season").check();
  const seasonName = `Web setup ${Date.now()}`;
  await page.getByLabel("Registration name").fill(seasonName);
  await page.getByLabel("Start date").fill("2028-08-01");
  await page.getByLabel("End date").fill("2028-11-01");
  await page.getByLabel("Age as of").fill("2028-08-01");
  await page.getByRole("button", { name: "Start Setup" }).click();
  await expect(page.getByRole("heading", { name: /Season, divisions/i })).toBeVisible();

  await page.getByRole("button", { name: "Add Division" }).click();
  await page.getByLabel("Division name").fill("Varsity");
  await page.getByLabel("From").fill("5");
  await page.getByLabel("To").fill("6");
  await page.getByLabel("Place cap").fill("18");
  await page.getByRole("button", { name: "Save division" }).click();
  await expect(page.getByRole("cell", { name: "Varsity" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "18" })).toBeVisible();

  await page.getByLabel("Amount families pay").fill("125");
  await page.getByRole("button", { name: "Save fee" }).click();
  await expect(page.getByText("Fee saved")).toBeVisible();

  await page.getByRole("button", { name: "Save questions" }).click();
  await expect(page.getByText("Questions saved")).toBeVisible();
  while ((await page.getByRole("button", { name: "Dismiss" }).count()) > 0) {
    await page.getByRole("button", { name: "Dismiss" }).first().click();
  }

  await page.getByRole("button", { name: "Next: Waivers" }).click();
  await expect(page.getByRole("heading", { name: "Waivers", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Upload" }).first().click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "concussion.pdf",
    mimeType: "application/pdf",
    buffer: tinyPdf(),
  });
  await page.getByRole("button", { name: "Save waiver" }).click();
  await expect(page.getByText("concussion.pdf")).toBeVisible();
});
