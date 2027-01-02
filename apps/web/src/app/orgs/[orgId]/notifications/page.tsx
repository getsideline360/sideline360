"use client";

import { use } from "react";
import { PortalApp } from "@/components/PortalApp";

export default function OrgNotificationsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = use(params);
  return <PortalApp orgId={orgId} accountPage="notifications" />;
}
