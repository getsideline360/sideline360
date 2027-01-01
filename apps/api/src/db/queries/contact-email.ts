import type { OrgContactEmail } from "@sm/contracts";
import type { Tx } from "../pool.js";
import { toChange } from "./clubs.js";

export async function getOrgContactEmail(tx: Tx, orgId: string): Promise<OrgContactEmail> {
  const rows = await tx<{ contact_email: string | null }[]>`
    select app.organization_contact_email(${orgId}::uuid) as contact_email`;
  return { contactEmail: rows[0]?.contact_email ?? null };
}

export async function setOrgContactEmail(
  tx: Tx,
  orgId: string,
  contactEmail: string,
  expectedContactEmail: string | null,
): Promise<OrgContactEmail> {
  const rows = await tx<{ contact_email: string }[]>`
    select app.set_organization_contact_email(${orgId}::uuid, ${contactEmail}, ${expectedContactEmail}) as contact_email`;
  return { contactEmail: rows[0]?.contact_email ?? contactEmail };
}

/** Who last changed the club contact email (the audit entry's own name snapshot). */
export async function lastOrgContactEmailChange(tx: Tx, orgId: string) {
  const rows = await tx<{ name: string | null; is_me: boolean; at: Date }[]>`
    select e.actor_display_name as name, coalesce(e.actor_adult_id = authz.current_adult_id(), false) as is_me,
           e.occurred_at as at
      from audit.entry e
     where e.action = 'org.contact_email_changed' and e.organization_ids @> array[${orgId}::uuid]
     order by e.id desc limit 1`;
  return toChange(rows[0]);
}
