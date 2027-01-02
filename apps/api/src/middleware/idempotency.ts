import { Uuid } from "@sm/contracts";
import type { Context } from "hono";
import { ApiProblem } from "./errors.js";

/**
 * 185: writes that change club settings require `Idempotency-Key`. The existing client keys are
 * UUIDs. A missing or invalid key is 422 `validation_failed` and writes nothing. Replay of the
 * same key with the same body is handled by the caller (the contact-email write is a no-op when
 * the stored value is unchanged).
 */
export function requireIdempotencyKey(c: Context): string {
  const raw = c.req.header("Idempotency-Key");
  const parsed = Uuid.safeParse(raw);
  if (!parsed.success) {
    throw ApiProblem.of("validation_failed", { fields: { "Idempotency-Key": "invalid" } });
  }
  return parsed.data;
}
