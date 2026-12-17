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

export type SessionUser = {
  id: string;
  email: string;
  name: string;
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

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const response = await fetch(`${API_URL}/api/auth/get-session`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as {
      user?: { id?: unknown; email?: unknown; name?: unknown };
    } | null;
    const user = body?.user;
    if (
      !user ||
      typeof user.id !== "string" ||
      typeof user.email !== "string" ||
      typeof user.name !== "string"
    ) {
      return null;
    }
    return { id: user.id, email: user.email, name: user.name };
  } catch {
    return null;
  }
}

export function updateDisplayName(name: string): Promise<AuthResult> {
  return postAuth("/api/auth/update-user", { name }, "Could not update name.");
}

export function signOut(): Promise<AuthResult> {
  return postAuth("/api/auth/sign-out", {}, "Log out failed.");
}
