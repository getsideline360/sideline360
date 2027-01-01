import type { OrgContactEmail } from "@sm/contracts";
import type { Tx } from "../pool.js";

export async function getOrgContactEmail(tx: Tx, orgId: string): Promise<OrgContactEmail> {
  const rows = await tx<{ contact_email: string | null }[]>`
    select app.organization_contact_email(${orgId}::uuid) as contact_email`;
  return { contactEmail: rows[0]?.contact_email ?? null };
}

export async function setOrgContactEmail(
  tx: Tx,
  orgId: string,
  contactEmail: string,
): Promise<OrgContactEmail> {
  const rows = await tx<{ contact_email: string }[]>`
    select app.set_organization_contact_email(${orgId}::uuid, ${contactEmail}) as contact_email`;
  return { contactEmail: rows[0]?.contact_email ?? contactEmail };
}
