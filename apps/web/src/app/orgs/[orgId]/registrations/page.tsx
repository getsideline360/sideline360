"use client";

import { use } from "react";
import { PortalApp } from "@/components/PortalApp";

export default function RegistrationsPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = use(params);
  return <PortalApp orgId={orgId} tab="registrations" />;
}
