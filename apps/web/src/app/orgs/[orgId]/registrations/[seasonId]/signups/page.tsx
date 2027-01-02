"use client";

import { use } from "react";
import { PortalApp } from "@/components/PortalApp";

export default function SignupsPage({
  params,
}: {
  params: Promise<{ orgId: string; seasonId: string }>;
}) {
  const { orgId, seasonId } = use(params);
  return <PortalApp orgId={orgId} tab="registrations" signupsSeasonId={seasonId} />;
}
