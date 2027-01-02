"use client";

import type { Mode } from "@sm/theme";
import { useState } from "react";
import { SignInForm } from "./SignInForm";
import { SignInLayout } from "./SignInLayout";

export function SignInPageClient({ initialMode }: { initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  return (
    <SignInLayout mode={mode} onMode={setMode}>
      <SignInForm />
    </SignInLayout>
  );
}
