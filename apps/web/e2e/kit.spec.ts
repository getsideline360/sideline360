import { expect, test } from "@playwright/test";

test("kit page returns 404 from a production server", async ({ request }) => {
  const response = await request.get("/dev/kit");
  expect(response.status()).toBe(404);
});
