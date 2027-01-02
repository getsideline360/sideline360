import {
  type MarkPaidRequest,
  type RegistrationPayment,
  RegistrationPayment as RegistrationPaymentSchema,
  type SeasonPayments,
  SeasonPayments as SeasonPaymentsSchema,
} from "@sm/contracts";
import { createBrowserApiClient } from "@/lib/api";

export async function fetchSeasonPayments(
  orgId: string,
  seasonId: string,
): Promise<SeasonPayments> {
  return SeasonPaymentsSchema.parse(
    await createBrowserApiClient().get(`/v1/admin/orgs/${orgId}/seasons/${seasonId}/payments`),
  );
}

export async function fetchRegistrationPayment(
  orgId: string,
  seasonId: string,
  registrationId: string,
): Promise<RegistrationPayment> {
  return RegistrationPaymentSchema.parse(
    await createBrowserApiClient().get(
      `/v1/admin/orgs/${orgId}/seasons/${seasonId}/payments/${registrationId}`,
    ),
  );
}

function paymentPath(orgId: string, seasonId: string, registrationId: string): string {
  return `/v1/admin/orgs/${orgId}/seasons/${seasonId}/payments/${registrationId}`;
}

/** Mark and undo-mark take no idempotency header. */
export async function markPayment(
  orgId: string,
  seasonId: string,
  registrationId: string,
  body: MarkPaidRequest,
): Promise<RegistrationPayment> {
  return RegistrationPaymentSchema.parse(
    await createBrowserApiClient().request(
      "POST",
      `${paymentPath(orgId, seasonId, registrationId)}/mark`,
      {
        body,
      },
    ),
  );
}

export async function undoMarkPayment(
  orgId: string,
  seasonId: string,
  registrationId: string,
): Promise<RegistrationPayment> {
  return RegistrationPaymentSchema.parse(
    await createBrowserApiClient().request(
      "POST",
      `${paymentPath(orgId, seasonId, registrationId)}/undo-mark`,
      { body: {} },
    ),
  );
}
