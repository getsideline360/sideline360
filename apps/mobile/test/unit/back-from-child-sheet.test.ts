import { describe, expect, it } from "@jest/globals";
import { isOverChildSheet } from "@/features/children/useBackFromChildSheet";

const stack = (...names: string[]) => ({
  index: names.length - 1,
  routes: names.map((name) => ({ name })),
});

describe("[119d] a child's sheet under the page", () => {
  it("is found under a page opened from it", () => {
    expect(isOverChildSheet(stack("index", "[childId]/index", "[childId]/more"))).toBe(true);
  });

  it("is found two pages down: Activity from More options over the sheet", () => {
    expect(
      isOverChildSheet(stack("index", "[childId]/index", "[childId]/more", "[childId]/activity")),
    ).toBe(true);
  });

  it("is not there for a page opened from Family's list or a link", () => {
    expect(isOverChildSheet(stack("index", "[childId]/guardians"))).toBe(false);
    expect(isOverChildSheet(undefined)).toBe(false);
  });

  it("does not count the sheet itself, or one opened over the page", () => {
    expect(isOverChildSheet(stack("index", "[childId]/index"))).toBe(false);
    expect(
      isOverChildSheet({
        index: 1,
        routes: [{ name: "index" }, { name: "add" }, { name: "[childId]/index" }],
      }),
    ).toBe(false);
  });
});
