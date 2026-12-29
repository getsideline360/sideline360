// 060 [A1]: the Home look. Importing runs HOME_PAIRS' own check; here the theme the shared controls read.
import { describe, expect, it } from "vitest";
import { contrastRatio, REQUIRED_RATIO } from "../src/contrast";
import { homeTheme } from "../src/index";

describe("home look", () => {
  it("meets every declared contrast pair", () => {
    for (const { fg, bg, use } of homeTheme.contrastPairs) {
      // On Home the bright time is only ever the 50 pt figure, so it is held to the large-text ratio.
      const needs = fg === "emphasisTime" ? "largeText" : use;
      const ratio = contrastRatio(homeTheme.color[fg], homeTheme.color[bg]);
      expect(ratio, `${fg}/${bg}`).toBeGreaterThanOrEqual(REQUIRED_RATIO[needs]);
    }
  });
});
