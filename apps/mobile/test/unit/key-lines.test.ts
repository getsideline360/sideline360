/** 145 [A5] When Schedule's child key folds: more than two lines, whichever child is chosen. */
import { describe, expect, it } from "@jest/globals";
import { keyFolds, linesOf } from "@/features/home/keyLines";

describe("linesOf", () => {
  it("fills a line up to the exact width, gaps included", () => {
    expect(linesOf([100, 100], 206, 6)).toBe(1);
    expect(linesOf([100, 100], 205, 6)).toBe(2);
  });
  it("a name wider than the row counts every line it wraps to", () => {
    expect(linesOf([450], 200, 6)).toBe(3);
    expect(linesOf([450, 50], 200, 6)).toBe(4);
  });
});

describe("keyFolds", () => {
  it("two lines stay open, three fold", () => {
    expect(keyFolds([90, 90, 90, 90], 220, 6, 24)).toBe(false);
    expect(keyFolds([150, 150, 150], 220, 6, 24)).toBe(true);
  });
  it("folds from the start when choosing a child would need the third line", () => {
    expect(linesOf([107, 107, 107, 107], 220, 6)).toBe(2);
    expect(keyFolds([107, 107, 107, 107], 220, 6, 24)).toBe(true);
  });
});
