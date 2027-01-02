import { describe, expect, it } from "vitest";
import { mapSendError, mapVerifyError } from "../src/lib/sign-in-errors";

describe("verify error mapping", () => {
  it("maps otp_expired to the wrong-code screen", () => {
    expect(mapVerifyError({ code: "otp_expired", status: 403 })).toBe("wrong");
  });

  it("maps invalid_credentials to the wrong-code screen", () => {
    expect(mapVerifyError({ code: "invalid_credentials", status: 400 })).toBe("wrong");
  });

  it("maps rate-limit codes and HTTP 429 to the locked screen", () => {
    expect(mapVerifyError({ code: "over_request_rate_limit", status: 429 })).toBe("locked");
    expect(mapVerifyError({ code: "over_email_send_rate_limit", status: 429 })).toBe("locked");
    expect(mapVerifyError({ status: 429 })).toBe("locked");
  });

  it("does not use message text to choose a screen", () => {
    expect(
      mapVerifyError({
        code: "invalid_credentials",
        status: 400,
        message: "Token has expired or is invalid",
      }),
    ).toBe("wrong");
    expect(
      mapVerifyError({
        status: 400,
        message: "over_request_rate_limit otp_expired too many attempts",
      }),
    ).toBe("wrong");
  });
});

describe("send error mapping", () => {
  it("maps send rate limits to send-limit and other failures to send-error", () => {
    expect(mapSendError({ code: "over_email_send_rate_limit", status: 429 })).toBe("send-limit");
    expect(mapSendError({ status: 429 })).toBe("send-limit");
    expect(mapSendError({ code: "unexpected_failure", status: 500 })).toBe("send-error");
  });
});
