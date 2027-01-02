import { describe, expect, it } from "vitest";
import {
  LAST_CLUB_KEY,
  readRememberedClubId,
  rememberClubId,
  rememberedClubIfAllowed,
} from "../src/lib/remembered-club";

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem(key: string) {
      return data[key] ?? null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    removeItem(key: string) {
      delete data[key];
    },
    data,
  };
}

describe("remembered club", () => {
  it("stores only the org id", () => {
    const store = memoryStore();
    rememberClubId(store, "11111111-1111-4111-8111-111111111111");
    expect(store.data).toEqual({
      [LAST_CLUB_KEY]: "11111111-1111-4111-8111-111111111111",
    });
    expect(readRememberedClubId(store)).toBe("11111111-1111-4111-8111-111111111111");
  });

  it("ignores a stored value that is not an org id", () => {
    const store = memoryStore({ [LAST_CLUB_KEY]: "admin@oakridgeyouth.org" });
    expect(readRememberedClubId(store)).toBeNull();
  });

  it("returns the remembered club only when it is still in the staff.manage list", () => {
    const allowed = ["11111111-1111-4111-8111-111111111111"];
    expect(rememberedClubIfAllowed("11111111-1111-4111-8111-111111111111", allowed)).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
    expect(rememberedClubIfAllowed("22222222-2222-4222-8222-222222222222", allowed)).toBeNull();
  });
});
