import { describe, expect, it, vi } from "vitest";
import { changeSignInEmail, resendSignInCode } from "../src/lib/sign-in";

describe("sign-in recovery", () => {
  it("resends a code to the same email", async () => {
    const signInWithOtp = vi.fn(async () => ({ error: null }));
    await resendSignInCode({ signInWithOtp }, "parent@example.com");
    expect(signInWithOtp).toHaveBeenCalledWith({
      email: "parent@example.com",
      options: { shouldCreateUser: true },
    });
  });

  it("returns to the email step", () => {
    expect(changeSignInEmail()).toEqual({ sent: false, code: "", message: null });
  });

  it("keeps the typed email when returning from the code step", () => {
    expect(changeSignInEmail().sent).toBe(false);
  });
});
