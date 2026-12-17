"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type UnitCreateInput,
  unitCreateSchema,
  unitUpdateSchema,
} from "@stride/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { type Resolver, useForm } from "react-hook-form";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  ApiClientError,
  createUnit,
  getSettings,
  getUnit,
  updateUnit,
} from "@/lib/api-client";
import { cn } from "@/lib/utils";

const inputClass =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const YEARS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

type UnitFormValues = UnitCreateInput;

type Defaults = {
  title: string;
  code: string;
  description: string;
  year: number;
  semester: 1 | 2;
};

function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return "Something went wrong. Try again.";
}

function validationDetails(
  details: unknown,
): { path: string; message: string }[] {
  if (!Array.isArray(details)) {
    return [];
  }
  return details.filter(
    (item): item is { path: string; message: string } =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as { path?: unknown }).path === "string" &&
      typeof (item as { message?: unknown }).message === "string",
  );
}

export function UnitForm({
  mode,
  unitId,
}: {
  mode: "create" | "edit";
  unitId?: string;
}) {
  const [defaults, setDefaults] = useState<Defaults | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setError(null);
      try {
        if (mode === "create") {
          const settings = await getSettings();
          if (!active) return;
          setDefaults({
            title: "",
            code: "",
            description: "",
            year: Math.min(Math.max(settings.currentYear, 1), 10),
            semester: settings.currentSemester,
          });
        } else {
          if (!unitId) {
            setError("Unit not found.");
            return;
          }
          const unit = await getUnit(unitId);
          if (!active) return;
          setDefaults({
            title: unit.title,
            code: unit.code ?? "",
            description: unit.description ?? "",
            year: unit.year,
            semester: unit.semester,
          });
        }
      } catch (loadError) {
        if (active) {
          setError(errorMessage(loadError));
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [mode, unitId]);

  const backHref = mode === "create" ? "/dashboard" : `/units/${unitId}`;

  if (error) {
    return (
      <div
        className="flex flex-col items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4"
        role="alert"
      >
        <p className="text-destructive text-sm">{error}</p>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={backHref}
        >
          Go back
        </Link>
      </div>
    );
  }

  if (!defaults) {
    return (
      <output className="text-muted-foreground text-sm">
        Loading unit form...
      </output>
    );
  }

  return <UnitFormFields defaults={defaults} mode={mode} unitId={unitId} />;
}

function UnitFormFields({
  mode,
  unitId,
  defaults,
}: {
  mode: "create" | "edit";
  unitId?: string;
  defaults: Defaults;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UnitFormValues>({
    resolver: zodResolver(
      mode === "create" ? unitCreateSchema : unitUpdateSchema,
    ) as unknown as Resolver<UnitFormValues>,
    defaultValues: defaults,
  });

  const backHref = mode === "create" ? "/dashboard" : `/units/${unitId}`;

  async function onSubmit(values: UnitFormValues) {
    setFormError(null);
    const payload: UnitCreateInput = {
      title: values.title,
      code: values.code?.trim() ? values.code.trim() : null,
      description:
        values.description && values.description.trim() !== ""
          ? values.description
          : null,
      year: values.year,
      semester: values.semester,
    };
    try {
      const saved =
        mode === "create"
          ? await createUnit(payload)
          : await updateUnit(unitId ?? "", payload);
      router.push(`/units/${saved.id}`);
    } catch (submitError) {
      if (submitError instanceof ApiClientError) {
        const details = validationDetails(submitError.details);
        const fields: (keyof UnitFormValues)[] = [
          "title",
          "code",
          "description",
          "year",
          "semester",
        ];
        const matched = details.filter((detail) =>
          fields.includes(detail.path as keyof UnitFormValues),
        );
        for (const detail of matched) {
          setError(detail.path as keyof UnitFormValues, {
            type: "server",
            message: detail.message,
          });
        }
        if (matched.length === 0) {
          setFormError(submitError.message);
        }
        return;
      }
      setFormError("Something went wrong. Try again.");
    }
  }

  function onInvalid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onInvalid={onInvalid}
      onSubmit={handleSubmit(onSubmit)}
    >
      <div className="flex flex-col gap-2">
        <label className="text-sm" htmlFor="unit-title">
          Title
        </label>
        <input
          {...register("title")}
          aria-invalid={errors.title ? true : undefined}
          className={cn(inputClass, errors.title && "border-destructive")}
          id="unit-title"
          maxLength={200}
        />
        {errors.title ? (
          <p className="text-destructive text-sm" role="alert">
            {errors.title.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm" htmlFor="unit-code">
          Code (optional)
        </label>
        <input
          {...register("code")}
          aria-invalid={errors.code ? true : undefined}
          className={cn(inputClass, errors.code && "border-destructive")}
          id="unit-code"
          maxLength={32}
        />
        {errors.code ? (
          <p className="text-destructive text-sm" role="alert">
            {errors.code.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm" htmlFor="unit-description">
          Description (optional)
        </label>
        <textarea
          {...register("description")}
          aria-invalid={errors.description ? true : undefined}
          className={cn(
            inputClass,
            "min-h-24 resize-y py-2",
            errors.description && "border-destructive",
          )}
          id="unit-description"
          maxLength={2000}
        />
        {errors.description ? (
          <p className="text-destructive text-sm" role="alert">
            {errors.description.message}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <label className="text-sm" htmlFor="unit-year">
            Year
          </label>
          <select
            {...register("year", { valueAsNumber: true })}
            className={cn(inputClass, errors.year && "border-destructive")}
            id="unit-year"
          >
            {YEARS.map((year) => (
              <option key={year} value={year}>
                Year {year}
              </option>
            ))}
          </select>
          {errors.year ? (
            <p className="text-destructive text-sm" role="alert">
              {errors.year.message}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm" htmlFor="unit-semester">
            Semester
          </label>
          <select
            {...register("semester", { valueAsNumber: true })}
            className={cn(inputClass, errors.semester && "border-destructive")}
            id="unit-semester"
          >
            <option value={1}>Semester 1</option>
            <option value={2}>Semester 2</option>
          </select>
          {errors.semester ? (
            <p className="text-destructive text-sm" role="alert">
              {errors.semester.message}
            </p>
          ) : null}
        </div>
      </div>

      {formError ? (
        <p className="text-destructive text-sm" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        <Button disabled={isSubmitting} type="submit">
          {isSubmitting
            ? mode === "create"
              ? "Creating..."
              : "Saving..."
            : mode === "create"
              ? "Create unit"
              : "Save changes"}
        </Button>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={backHref}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
