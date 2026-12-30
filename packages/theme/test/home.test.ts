// 060 [A1]: the Home look. Importing runs HOME_PAIRS' own check; here the theme the shared controls read.
import { describe, expect, it } from "vitest";
import { contrastRatio, REQUIRED_RATIO } from "../src/contrast";
import { home, homeTheme } from "../src/index";
import { getTheme } from "../tokens-1.5/theme";

describe("home look", () => {
  it("meets every declared contrast pair", () => {
    for (const { fg, bg, use } of homeTheme.contrastPairs) {
      // On Home the bright time is only ever the 50 pt figure, so it is held to the large-text ratio.
      const needs = fg === "emphasisTime" ? "largeText" : use;
      const ratio = contrastRatio(homeTheme.color[fg], homeTheme.color[bg]);
      expect(ratio, `${fg}/${bg}`).toBeGreaterThanOrEqual(REQUIRED_RATIO[needs]);
    }
  });

  // 114a [A4]: a chat role tag is a word on a tint, so each holds the text ratio.
  it("keeps every role tag readable", () => {
    for (const [role, { text, tint }] of Object.entries(home.roleTag)) {
      expect(contrastRatio(text, tint), role).toBeGreaterThanOrEqual(REQUIRED_RATIO.text);
    }
  });

  // 114a [A1]: the values agreed with the web come from tokens 1.5.0, so the two cannot drift.
  it("reads the shared values from tokens 1.5.0", () => {
    const shared = getTheme("light");
    expect(homeTheme.color.background).toBe(shared.colors.bg);
    expect(homeTheme.color.text).toBe(shared.colors["text-primary"]);
    expect(homeTheme.color.onStatusDanger).toBe(shared.colors.danger);
    expect(homeTheme.type.body.fontSize).toBe(shared.typography.body.mobile.size);
    expect(homeTheme.radius.md).toBe(shared.radius.md);
  });
});
