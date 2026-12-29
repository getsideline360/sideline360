import { cookies } from "next/headers";
import { SignInForm } from "@/components/SignInForm";
import { MODE_COOKIE, modeFromUserChoice } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const cookieStore = await cookies();
  const mode = modeFromUserChoice(cookieStore.get(MODE_COOKIE)?.value);
  const logo =
    mode === "dark"
      ? "/logos/sideline360-lockup-on-dark.svg"
      : "/logos/sideline360-lockup-on-light.svg";
  return (
    <main className="sign-in">
      <img className="logo" src={logo} alt="Sideline360" />
      <h1>Sign in</h1>
      <p>We’ll email you a one-time code.</p>
      <SignInForm />
    </main>
  );
}
