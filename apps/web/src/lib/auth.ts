import { API_URL, readErrorMessage } from "./api";

export type SignUpInput = {
  name: string;
  email: string;
  password: string;
};

export type SignInInput = {
  email: string;
  password: string;
};

export type AuthResult = { ok: true } | { ok: false; message: string };

async function postAuth(
  path: string,
  body: unknown,
  fallbackMessage: string,
): Promise<AuthResult> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      return { ok: true };
    }
    return {
      ok: false,
      message: await readErrorMessage(response, fallbackMessage),
    };
  } catch {
    return {
      ok: false,
      message: "Cannot reach the server. Check that the API is running.",
    };
  }
}

export function signUp(input: SignUpInput): Promise<AuthResult> {
  return postAuth("/api/auth/sign-up/email", input, "Sign up failed.");
}

export function signIn(input: SignInInput): Promise<AuthResult> {
  return postAuth("/api/auth/sign-in/email", input, "Sign in failed.");
}
