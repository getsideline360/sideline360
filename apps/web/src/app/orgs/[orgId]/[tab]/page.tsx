"use client";

import { use } from "react";
import { PortalApp } from "@/components/PortalApp";

export default function OrgTabPage({
  params,
}: {
  params: Promise<{ orgId: string; tab: string }>;
}) {
  const { orgId, tab } = use(params);
  return <PortalApp orgId={orgId} tab={tab} />;
}
