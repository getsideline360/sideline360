"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PermissionDenied } from "@/components/PermissionDenied";
import { Shell } from "@/components/Shell";
import { createBrowserApiClient } from "@/lib/api";
import { isDevSessionActive } from "@/lib/dev-session";
import { homeGate } from "@/lib/home-gate";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";
import { getBrowserAccessToken } from "@/lib/supabase/browser";
import { ErrorState, LoadingState } from "@/ui/States";

function readMode() {
  const match = document.cookie.match(new RegExp(`(?:^|; )${MODE_COOKIE}=([^;]*)`));
  return modeFromUserChoice(match?.[1]);
}

export default function HomePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [dev, setDev] = useState(false);
  const [mode, setMode] = useState<"light" | "dark">("light");

  useEffect(() => {
    setMode(readMode());
    setDev(isDevSessionActive());
    void getBrowserAccessToken().then((token) => {
      if (!token && !isDevSessionActive()) router.replace("/sign-in");
      else setReady(true);
    });
  }, [router]);

  const me = useQuery({
    queryKey: ["me"],
    enabled: ready && !dev,
    queryFn: () => createBrowserApiClient().get("/v1/me"),
    retry: false,
  });

  const gate = homeGate({
    ready,
    dev,
    pending: me.isPending,
    error: me.error,
  });

  useEffect(() => {
    if (gate === "sign-in") router.replace("/sign-in");
  }, [gate, router]);

  if (gate === "loading" || gate === "sign-in") return <LoadingState label="Checking sign-in" />;
  if (gate === "denied") return <PermissionDenied mode={mode} />;
  if (gate === "error") {
    return (
      <ErrorState
        title="Could not load this page"
        detail="The request failed. Try again."
        onRetry={() => {
          void me.refetch();
        }}
      />
    );
  }
  return <Shell mode={mode} devSession={dev} />;
}
