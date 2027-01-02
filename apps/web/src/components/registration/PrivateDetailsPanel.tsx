"use client";

import type { PrivateDetails } from "@sm/contracts";
import { useEffect, useState } from "react";
import { signupsApi } from "@/lib/signups-api";
import {
  formatAddress,
  healthLabel,
  insuranceLabel,
  mapSignupFailure,
  privateUnavailable,
} from "@/lib/signups-view";

type PrivateState =
  | { kind: "closed" }
  | { kind: "loading" }
  | { kind: "ready"; details: PrivateDetails }
  | { kind: "unavailable" }
  | { kind: "error" };

/** In-memory only. Never cached, never written to storage, cleared when the drawer closes. */
export function PrivateDetailsPanel({
  orgId,
  seasonId,
  registrationId,
  canOpen,
  drawerOpen,
}: {
  orgId: string;
  seasonId: string;
  registrationId: string;
  canOpen: boolean;
  drawerOpen: boolean;
}) {
  const [state, setState] = useState<PrivateState>({ kind: "closed" });

  useEffect(() => {
    if (!drawerOpen) setState({ kind: "closed" });
  }, [drawerOpen]);

  useEffect(() => {
    if (registrationId && orgId && seasonId) setState({ kind: "closed" });
  }, [registrationId, orgId, seasonId]);

  if (!canOpen) return null;

  const open = async () => {
    setState({ kind: "loading" });
    try {
      const details = await signupsApi.openPrivate(orgId, seasonId, registrationId);
      setState({ kind: "ready", details });
    } catch (error) {
      if (privateUnavailable(error) || mapSignupFailure(error).kind === "denied") {
        setState({ kind: "unavailable" });
        return;
      }
      setState({ kind: "error" });
    }
  };

  return (
    <section className="signupprivate">
      <h3>Private details</h3>
      {state.kind === "closed" ? (
        <>
          <p className="regmeta">
            Address, health and insurance stay closed until you open them. Each open is logged.
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => void open()}>
            Open private details
          </button>
        </>
      ) : null}
      {state.kind === "loading" ? <p role="status">Opening private details</p> : null}
      {state.kind === "unavailable" ? <p role="status">These details are not available.</p> : null}
      {state.kind === "error" ? (
        <p role="alert">Could not open private details. Try again.</p>
      ) : null}
      {state.kind === "ready" ? <PrivateValues details={state.details} /> : null}
    </section>
  );
}

function PrivateValues({ details }: { details: PrivateDetails }) {
  const addressHidden = details.hidden.includes("address");
  const healthHidden = details.hidden.includes("health");
  const insuranceHidden = details.hidden.includes("insurance");
  const health = healthLabel(details.health);
  const insurance = insuranceLabel(details.insurance);

  return (
    <dl className="signupdl">
      <div className="signupdlrow">
        <dt>Address</dt>
        <dd>
          {addressHidden
            ? "Hidden"
            : details.address
              ? formatAddress(details.address)
              : "Not shared"}
        </dd>
      </div>
      <div className="signupdlrow">
        <dt>Health</dt>
        <dd>{healthHidden ? "Hidden" : (health ?? "Not shared")}</dd>
      </div>
      <div className="signupdlrow">
        <dt>Insurance</dt>
        <dd>{insuranceHidden ? "Hidden" : (insurance ?? "Not shared")}</dd>
      </div>
    </dl>
  );
}
