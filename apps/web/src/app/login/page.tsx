"use client";

import { APP_NAME } from "@stride/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { signIn } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setSubmitting(true);
    const result = await signIn({ email: trimmedEmail, password });
    if (!result.ok) {
      setError(result.message);
      setSubmitting(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-6">
        <h1 className="font-semibold text-2xl tracking-tight">
          Log in to {APP_NAME}
        </h1>
        <p className="mt-2 text-muted-foreground text-sm">
          Track your learning progress.
        </p>
        <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-2">
            <label className="text-sm" htmlFor="email">
              Email
            </label>
            <input
              autoComplete="email"
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              id="email"
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              value={email}
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm" htmlFor="password">
              Password
            </label>
            <input
              autoComplete="current-password"
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              id="password"
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              value={password}
            />
          </div>
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
          <Button disabled={submitting} type="submit">
            {submitting ? "Logging in..." : "Log in"}
          </Button>
        </form>
        <p className="mt-6 text-muted-foreground text-sm">
          No account?{" "}
          <Link className="text-foreground underline" href="/signup">
            Sign up
          </Link>
        </p>
      </div>
    </main>
  );
}
