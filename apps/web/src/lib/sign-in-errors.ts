export type SignInAuthError = {
  message?: string | undefined;
  code?: string | undefined;
  status?: number | undefined;
};

export type VerifyScreen = "wrong" | "expired" | "locked";
export type SendScreen = "send-error" | "send-limit" | "locked";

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
  // Supabase returns otp_expired for a wrong code as well as an expired one.
  if (error.code === "otp_expired") return "wrong";
  return "wrong";
}

/** Maps a send/resend failure by error code or HTTP status. Message text is ignored. */
export function mapSendError(error: SignInAuthError): SendScreen {
  if (isRateLimited(error)) return "send-limit";
  return "send-error";
}
