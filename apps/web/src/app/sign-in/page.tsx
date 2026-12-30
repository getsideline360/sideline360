import { cookies } from "next/headers";
import { ModeToggle } from "@/components/ModeToggle";
import { SignInForm } from "@/components/SignInForm";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const cookieStore = await cookies();
  const mode = modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  return (
    <div className="sign-in-page">
      <header className="signinhero">
        <img className="logo" src="/logos/sideline360-lockup-on-dark.svg" alt="Sideline360" />
        <h1>Sign in</h1>
        <p>We’ll email you a one-time code.</p>
      </header>
      <section className="signincard card">
        <div className="kit-row" style={{ justifyContent: "flex-end" }}>
          <ModeToggle mode={mode} />
        </div>
        <SignInForm />
      </section>
    </div>
  );
}
