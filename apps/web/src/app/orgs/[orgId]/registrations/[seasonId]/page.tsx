"use client";

import { use } from "react";
import { PortalApp } from "@/components/PortalApp";

export default function RegistrationSetupPage({
  params,
}: {
  params: Promise<{ orgId: string; seasonId: string }>;
}) {
  const { orgId, seasonId } = use(params);
  return <PortalApp orgId={orgId} tab="registrations" setupSeasonId={seasonId} />;
}
