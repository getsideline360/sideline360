/** 118a A1, 158 A3: a sender's tag colour follows where they stand and whether they coach, never the label's words. */
import { describe, expect, it } from "@jest/globals";
import { tagTint } from "@/features/chat/RoleTag";

describe("[118a A1, 158 A3] the role tag's tint", () => {
  it("coaches are blue, other team staff violet, admins teal, a family member has none", () => {
    expect(tagTint({ place: "team_staff", coach: true })).toBe("blue");
    expect(tagTint({ place: "team_staff", coach: false })).toBe("violet");
    expect(tagTint({ place: "org_moderator", coach: false })).toBe("teal");
    expect(tagTint({ place: "family", coach: false })).toBeNull();
  });
});
