/**
 * 185 A5: ContactEmailCard — loading disables Save, validation shows the field error only,
 * 409 edit_conflict refetches and shows the conflict banner.
 */
import { describe, expect, it } from "@jest/globals";
import { waitFor } from "@testing-library/react-native";
import { ContactEmailCard } from "@/features/admin/ContactEmailCard";
import { fill, newApi, press } from "../_support";
import { AID, adminMe, adminWorld, chargers } from "../admin-fixtures";
import type { FakeApiImpl } from "../fake-api";
import { renderApp } from "../render";

const org = chargers();
const api = () => newApi(adminWorld([org])) as FakeApiImpl;

/** Holds every matching GET until released. */
function holdGets(apiImpl: FakeApiImpl, path: RegExp): { release: () => void } {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const inner = apiImpl.handle.bind(apiImpl);
  apiImpl.handle = async (input, init) => {
    const pathname = new URL(String(input), "http://fake.test").pathname;
    if ((init?.method ?? "GET") === "GET" && path.test(pathname)) await gate;
    return inner(input, init);
  };
  return { release };
}

const open = (a: FakeApiImpl) => {
  a.seed({ me: adminMe() });
  return renderApp(<ContactEmailCard orgId={AID.org1} />, { api: a });
};

describe("[185] ContactEmailCard", () => {
  it("disables Save while the contact email is loading", async () => {
    const a = api();
    const { release } = holdGets(a, /\/contact-email$/);
    const r = await open(a);
    expect(r.byTestId("org-contact-email-save").props.accessibilityState?.disabled).toBe(true);
    release();
    await waitFor(() =>
      expect(r.byTestId("org-contact-email-save").props.accessibilityState?.disabled).toBe(false),
    );
  });

  it("validation_failed shows only the field error, not ActionError", async () => {
    const r = await open(api());
    await waitFor(() => expect(r.queryByTestId("org-contact-email")).not.toBeNull());
    await fill(r, "org-contact-email", "not-an-email");
    await press(r, "org-contact-email-save");
    await waitFor(() => expect(r.queryByTestId("org-contact-email-action-error")).toBeNull());
    expect(r.queryByTestId("org-contact-email-error")).not.toBeNull();
  });

  it("409 edit_conflict refetches and shows the conflict banner", async () => {
    const a = api();
    a.fail("PUT", /\/contact-email$/, { status: 409, code: "edit_conflict" });
    const r = await open(a);
    await waitFor(() => expect(r.queryByTestId("org-contact-email")).not.toBeNull());
    const readsBefore = a.callsTo("GET", /\/contact-email$/).length;
    await fill(r, "org-contact-email", "club@example.test");
    await press(r, "org-contact-email-save");
    await waitFor(() => expect(r.queryByTestId("org-contact-email-conflict")).not.toBeNull());
    expect(r.queryByTestId("org-contact-email-action-error")).toBeNull();
    expect(a.callsTo("GET", /\/contact-email$/).length).toBeGreaterThan(readsBefore);
  });
});
