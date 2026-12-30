import { describe, expect, it } from "vitest";
import { sameOriginReturnUrl } from "../src/lib/return-path";

const here = "https://app.example/auth/mode";

describe("Light/Dark return path", () => {
  it("returns to a same-origin path", () => {
    expect(sameOriginReturnUrl("https://app.example/sign-in?next=1", here).href).toBe(
      "https://app.example/sign-in?next=1",
    );
  });

  it("falls back to / for another site, a bad Referer, or none", () => {
    expect(sameOriginReturnUrl("https://evil.example/phish", here).pathname).toBe("/");
    expect(sameOriginReturnUrl("not a url", here).pathname).toBe("/");
    expect(sameOriginReturnUrl(null, here).pathname).toBe("/");
  });

  it("keeps a normal same-site path", () => {
    const back = sameOriginReturnUrl("https://app.example/teams/1", here);
    expect(back.origin).toBe("https://app.example");
    expect(back.pathname).toBe("/teams/1");
  });

  it("falls back to / when the Referer path would leave this site", () => {
    for (const path of [
      "//evil.example",
      "/\\evil.example",
      "/%2F/evil.example",
      "/%5C/evil.example",
    ]) {
      const back = sameOriginReturnUrl(`https://app.example${path}`, here);
      expect(back.origin).toBe("https://app.example");
      expect(back.pathname).toBe("/");
    }
  });
});
