"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { UnitForm } from "@/components/unit-form";

function EditUnitRoute() {
  const params = useParams<{ unitId: string }>();
  return <UnitForm mode="edit" unitId={params.unitId} />;
}

export default function EditUnitPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header>
        <h1 className="font-semibold text-2xl tracking-tight">Edit unit</h1>
        <p className="mt-1 text-muted-foreground text-sm">
          Update the unit details.
        </p>
      </header>
      <Suspense
        fallback={
          <output className="text-muted-foreground text-sm">
            Loading unit form...
          </output>
        }
      >
        <EditUnitRoute />
      </Suspense>
    </main>
  );
}
