"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type SettingsInput,
  type SettingsResponse,
  settingsInputSchema,
} from "@stride/types";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ApiClientError, getSettings, updateSettings } from "@/lib/api-client";
import {
  getSessionUser,
  type SessionUser,
  signOut,
  updateDisplayName,
} from "@/lib/auth";

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return "Something went wrong. Try again.";
}

export function SettingsView() {
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    setSettings(null);
    setUser(null);
    try {
      const [nextSettings, nextUser] = await Promise.all([
        getSettings(),
        getSessionUser(),
      ]);
      if (!nextUser) {
        setLoadError("Could not load your account. Try again.");
        return;
      }
      setSettings(nextSettings);
      setUser(nextUser);
    } catch (error) {
      setLoadError(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loadError) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-semibold text-2xl tracking-tight">Settings</h1>
        <div
          className="flex flex-col items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4"
          role="alert"
        >
          <p className="text-destructive text-sm">{loadError}</p>
          <Button onClick={() => void load()} variant="outline">
            Try again
          </Button>
        </div>
      </main>
    );
  }

  if (!settings || !user) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-semibold text-2xl tracking-tight">Settings</h1>
        <output className="text-muted-foreground text-sm">
          Loading settings...
        </output>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-8 p-4 sm:p-8">
      <header>
        <h1 className="font-semibold text-2xl tracking-tight">Settings</h1>
      </header>

      <SettingsForm settings={settings} />
      <AccountSection user={user} onUserChange={setUser} />
    </main>
  );
}

function SettingsForm({ settings }: { settings: SettingsResponse }) {
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SettingsInput>({
    resolver: zodResolver(
      settingsInputSchema,
    ) as unknown as Resolver<SettingsInput>,
    defaultValues: {
      currentYear: settings.currentYear,
      currentSemester: settings.currentSemester,
    },
  });

  const maxYear = Math.max(10, settings.currentYear);
  const years = Array.from({ length: maxYear }, (_, index) => index + 1);

  async function onSubmit(values: SettingsInput) {
    setFormError(null);
    setSaved(false);
    try {
      await updateSettings(values);
      setSaved(true);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="font-medium text-sm">Current year and semester</h2>
      <p className="mt-1 text-muted-foreground text-sm">
        The dashboard shows this group first.
      </p>
      <form
        className="mt-4 flex flex-col gap-4"
        noValidate
        onSubmit={handleSubmit(onSubmit)}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <label className="text-sm" htmlFor="current-year">
              Current year
            </label>
            <select
              {...register("currentYear", { valueAsNumber: true })}
              className={selectClass}
              id="current-year"
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
            </select>
            {errors.currentYear ? (
              <p className="text-destructive text-sm" role="alert">
                {errors.currentYear.message}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm" htmlFor="current-semester">
              Current semester
            </label>
            <select
              {...register("currentSemester", { valueAsNumber: true })}
              className={selectClass}
              id="current-semester"
            >
              <option value={1}>Semester 1</option>
              <option value={2}>Semester 2</option>
            </select>
            {errors.currentSemester ? (
              <p className="text-destructive text-sm" role="alert">
                {errors.currentSemester.message}
              </p>
            ) : null}
          </div>
        </div>
        {formError ? (
          <p className="text-destructive text-sm" role="alert">
            {formError}
          </p>
        ) : null}
        {saved ? (
          <output className="text-muted-foreground text-sm">
            Settings saved.
          </output>
        ) : null}
        <div>
          <Button disabled={isSubmitting} type="submit">
            {isSubmitting ? "Saving..." : "Save settings"}
          </Button>
        </div>
      </form>
    </section>
  );
}

function AccountSection({
  user,
  onUserChange,
}: {
  user: SessionUser;
  onUserChange: (user: SessionUser) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameSaved, setNameSaved] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleSaveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameError(null);
    setNameSaved(false);
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Enter a display name.");
      return;
    }
    if (trimmed.length > 200) {
      setNameError("Display name must be 200 characters or fewer.");
      return;
    }
    setSavingName(true);
    const result = await updateDisplayName(trimmed);
    setSavingName(false);
    if (!result.ok) {
      setNameError(result.message);
      return;
    }
    onUserChange({ ...user, name: trimmed });
    setName(trimmed);
    setNameSaved(true);
  }

  async function handleLogout() {
    setLogoutError(null);
    setLoggingOut(true);
    const result = await signOut();
    if (!result.ok) {
      setLogoutError(result.message);
      setLoggingOut(false);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="font-medium text-sm">Account</h2>
      <p className="mt-1 text-muted-foreground text-sm">{user.email}</p>

      <form
        className="mt-4 flex flex-col gap-2"
        noValidate
        onSubmit={handleSaveName}
      >
        <label className="text-sm" htmlFor="display-name">
          Display name
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-invalid={nameError ? true : undefined}
            className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            id="display-name"
            maxLength={200}
            onChange={(event) => {
              setName(event.target.value);
              setNameSaved(false);
            }}
            value={name}
          />
          <Button disabled={savingName} type="submit" variant="outline">
            {savingName ? "Saving..." : "Save name"}
          </Button>
        </div>
        {nameError ? (
          <p className="text-destructive text-sm" role="alert">
            {nameError}
          </p>
        ) : null}
        {nameSaved ? (
          <output className="text-muted-foreground text-sm">
            Display name saved.
          </output>
        ) : null}
      </form>

      <div className="mt-6 border-border border-t pt-4">
        {logoutError ? (
          <p className="mb-2 text-destructive text-sm" role="alert">
            {logoutError}
          </p>
        ) : null}
        <Button
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          variant="outline"
        >
          {loggingOut ? "Logging out..." : "Log out"}
        </Button>
      </div>
    </section>
  );
}
