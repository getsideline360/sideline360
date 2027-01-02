"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  draftFromView,
  fieldErrorsFromApi,
  mapAccountFailure,
  type ProfileDraft,
  type ProfileFieldErrors,
  profileViewFromMe,
  validateProfileDraft,
} from "@/lib/account";
import { fetchMe, updateMe } from "@/lib/portal-api";
import { orgInitials } from "@/lib/portal-tabs";
import { AdminPageHead } from "@/ui/PageHead";
import { useToast } from "@/ui/Toast";
import "@/account/account.css";

export function ProfilePage({
  orgName,
  roleLabel = "Org Admin",
}: {
  orgName: string;
  roleLabel?: string;
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, retry: false });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileDraft>({ firstName: "", lastName: "", phone: "" });
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const view = me.data ? profileViewFromMe(me.data, roleLabel) : null;

  useEffect(() => {
    if (!me.data || editing) return;
    const next = profileViewFromMe(me.data, roleLabel);
    if (next) setDraft(draftFromView(next));
  }, [me.data, editing, roleLabel]);

  const save = useMutation({
    mutationFn: updateMe,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      setEditing(false);
      setErrors({});
      toast("Profile saved");
    },
    onError: (error) => {
      const mapped = mapAccountFailure(error);
      if (mapped === "invalid") {
        setErrors(fieldErrorsFromApi(error));
        return;
      }
      if (mapped === "conflict") {
        toast("This profile changed. Reload and try again.");
        return;
      }
      toast("Couldn’t save this profile. Try again.");
    },
  });

  if (me.isPending) {
    return (
      <AccountState title="My Profile" kicker={orgName} kind="loading" label="Loading profile" />
    );
  }
  if (me.error) {
    const mapped = mapAccountFailure(me.error);
    if (mapped === "denied") {
      return (
        <AccountState
          title="My Profile"
          kicker={orgName}
          kind="error"
          label="You don’t have access to this profile"
        />
      );
    }
    return (
      <AccountState
        title="My Profile"
        kicker={orgName}
        kind="error"
        label="Couldn’t load this profile"
        onRetry={() => {
          void me.refetch();
        }}
      />
    );
  }
  if (!view) {
    return (
      <AccountState
        title="My Profile"
        kicker={orgName}
        kind="empty"
        label="No profile details yet"
      />
    );
  }

  return (
    <div className="acct">
      <AdminPageHead
        kicker={`Signed in as ${view.fullName} · ${view.roleLabel}`}
        title="My Profile"
        sub={`Account details for ${orgName}.`}
      />
      <section className="acct-summary">
        <span className="acct-avatar" aria-hidden="true">
          {orgInitials(view.fullName)}
        </span>
        <div>
          <h2 className="acct-name">{view.fullName}</h2>
          <div className="acct-meta">
            <span className="acct-pill">{view.roleLabel}</span>
            <span>{orgName}</span>
          </div>
        </div>
      </section>
      <div className="acct-grid">
        <section className="acct-card">
          <div className="acct-cardh">
            <div>
              <h2>Personal & Contact Information</h2>
              <p>Name, email and mobile phone</p>
            </div>
            {editing ? (
              <div className="acct-editacts">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setDraft(draftFromView(view));
                    setErrors({});
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-blue"
                  disabled={save.isPending}
                  onClick={() => {
                    const parsed = validateProfileDraft(draft);
                    if (!parsed.ok) {
                      setErrors(parsed.errors);
                      return;
                    }
                    save.mutate(parsed.body);
                  }}
                >
                  Save Changes
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="acct-edit"
                onClick={() => {
                  setDraft(draftFromView(view));
                  setErrors({});
                  setEditing(true);
                }}
              >
                Edit
              </button>
            )}
          </div>
          {editing ? (
            <div className="acct-fields">
              <Field
                label="First name"
                value={draft.firstName}
                error={errors.firstName}
                onChange={(firstName) => setDraft((current) => ({ ...current, firstName }))}
              />
              <Field
                label="Last name"
                value={draft.lastName}
                error={errors.lastName}
                onChange={(lastName) => setDraft((current) => ({ ...current, lastName }))}
              />
              <ReadField label="Email" value={view.email} />
              <Field
                label="Mobile Phone"
                value={draft.phone}
                error={errors.phone}
                onChange={(phone) => setDraft((current) => ({ ...current, phone }))}
              />
              <div className="acct-field">
                <span>Role</span>
                <b className="acct-pill">{view.roleLabel}</b>
              </div>
            </div>
          ) : (
            <div className="acct-inforows">
              <InfoRow label="Full Name" value={view.fullName} />
              <InfoRow label="Email" value={view.email} />
              <InfoRow label="Mobile Phone" value={view.phoneDisplay} />
              <div className="acct-inforow">
                <span>Role</span>
                <b className="acct-pill">{view.roleLabel}</b>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div className="acct-field">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="acct-inforow">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function Field({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: string;
  error?: string | undefined;
  onChange: (value: string) => void;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="acct-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <p className="acct-error">{error}</p> : null}
    </div>
  );
}

export function AccountState({
  title,
  kicker,
  kind,
  label,
  onRetry,
}: {
  title: string;
  kicker: string;
  kind: "loading" | "empty" | "error";
  label: string;
  onRetry?: () => void;
}) {
  return (
    <div className="acct">
      <AdminPageHead kicker={kicker} title={title} />
      <div className="card stubcard">
        <div className="portalstate" role={kind === "error" ? "alert" : "status"}>
          <h2>{label}</h2>
          {kind === "loading" ? (
            <div className="portalskeleton" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          ) : null}
          {onRetry ? (
            <button type="button" className="btn btn-ghost" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
