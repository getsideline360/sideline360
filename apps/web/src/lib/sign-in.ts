type AuthClient = {
  signInWithOtp: (input: {
    email: string;
    options: { shouldCreateUser: boolean };
  }) => Promise<{ error: { message: string } | null }>;
};

/** Sends another sign-in code to the same email. */
export async function resendSignInCode(auth: AuthClient, email: string) {
  return auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
}

/** Leaves the code step so the visitor can enter a different email. */
export function changeSignInEmail() {
  return { sent: false, code: "", message: null };
}
