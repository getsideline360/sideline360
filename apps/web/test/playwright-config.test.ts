import { describe, expect, it } from "vitest";
import playwrightConfig from "../playwright.config";

describe("playwright", () => {
  it("starts the web app with a configured webServer", () => {
    expect(playwrightConfig.webServer).toBeDefined();
  });
});
