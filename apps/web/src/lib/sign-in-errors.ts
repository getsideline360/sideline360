export type SignInAuthError = {
  message?: string | undefined;
  code?: string | undefined;
  status?: number | undefined;
};

export type VerifyScreen = "wrong" | "expired" | "locked";
export type SendScreen = "send-error" | "locked";

const RATE_LIMIT_CODES = new Set([
  "over_request_rate_limit",
  "over_email_send_rate_limit",
  "over_sms_send_rate_limit",
]);

function isRateLimited(error: SignInAuthError): boolean {
  if (error.status === 429) return true;
  return Boolean(error.code && RATE_LIMIT_CODES.has(error.code));
}

/** Maps a verify failure by error code or HTTP status. Message text is ignored. */
export function mapVerifyError(error: SignInAuthError): VerifyScreen {
  if (isRateLimited(error)) return "locked";
  if (error.code === "otp_expired") return "expired";
  return "wrong";
}

/** Maps a send/resend failure by error code or HTTP status. Message text is ignored. */
export function mapSendError(error: SignInAuthError): SendScreen {
  if (isRateLimited(error)) return "locked";
  return "send-error";
}
