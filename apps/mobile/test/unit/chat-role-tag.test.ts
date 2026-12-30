/** 118a A1: a sender's tag colour follows where they stand, never the label's words. */
import { describe, expect, it } from "@jest/globals";
import { tagTint } from "@/features/chat/RoleTag";

describe("[118a A1] the role tag's tint", () => {
  it("team staff are blue, admins teal, a family member has none", () => {
    expect((["team_staff", "org_moderator", "family"] as const).map((p) => tagTint(p))).toEqual([
      "blue",
      "teal",
      null,
    ]);
  });
});
