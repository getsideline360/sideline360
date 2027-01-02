import type { NoticeItem } from "@sm/contracts";
import { describe, expect, it } from "vitest";
import { noticeSentence } from "../src/lib/notice-sentence";

function confirmed(subjectName: string, orgName: string): NoticeItem {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    kind: "admin_acceptance_confirmed",
    audience: "admin",
    createdAt: "2027-01-01T00:00:00.000Z",
    readAt: null,
    childId: null,
    inviteId: null,
    organizationId: "22222222-2222-4222-8222-222222222222",
    adminInviteId: null,
    params: { subjectName, orgName },
    target: { type: "none" },
  };
}

describe("noticeSentence", () => {
  it("gives two notices of the same kind different titles from their params", () => {
    const first = noticeSentence(confirmed("Alex Rivera", "Oakridge Youth"));
    const second = noticeSentence(confirmed("Jordan Hale", "Oakridge Youth"));
    expect(first).not.toBe(second);
    expect(first).toContain("Alex Rivera");
    expect(second).toContain("Jordan Hale");
  });

  it("returns a generic sentence for an unknown kind or missing params", () => {
    const known = confirmed("Alex Rivera", "Oakridge Youth");
    const unknown = noticeSentence({
      ...known,
      kind: "future_kind" as NoticeItem["kind"],
    });
    const missing = noticeSentence({
      ...known,
      params: undefined as unknown as NoticeItem["params"],
    });
    expect(unknown).not.toBe("future_kind");
    expect(unknown.length).toBeGreaterThan(0);
    expect(missing).toBe(unknown);
  });
});
