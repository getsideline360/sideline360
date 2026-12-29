/** 148 A9: the month's seven days on a phone's width (`@/features/home/monthFit`). */
import { describe, expect, it } from "@jest/globals";
import { monthFit } from "@/features/home/monthFit";

const phone = (width: number, fontScale = 1) =>
  monthFit({ room: width - 32, pagePadding: 16, border: 1, minDay: 44, fontScale });
const dayWidth = (width: number, f: ReturnType<typeof phone>) =>
  (width - 32 + 2 * (f.bleed - f.inset - 1)) / 7;

describe("[148 A9] monthFit", () => {
  it.each([320, 344, 360, 375, 393, 430, 700])("a day is at least 44 wide at %d", (width) => {
    const f = phone(width);
    expect(dayWidth(width, f)).toBeGreaterThanOrEqual(44);
    expect(f.bleed).toBeLessThanOrEqual(16);
  });

  it("only a narrow phone reaches into the page's padding", () => {
    expect(phone(320).bleed).toBeGreaterThan(0);
    expect(phone(375).bleed).toBe(0);
  });

  it("at 2x text two marks take two lines and weekdays one letter; at normal text neither", () => {
    expect(phone(320)).toMatchObject({ wraps: false, letters: false });
    expect(phone(320, 2)).toMatchObject({ wraps: true, letters: true });
    // Text in the grid stops growing at 2x.
    expect(phone(320, 3)).toEqual(phone(320, 2));
  });
});
