"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { UnitDetailView } from "./unit-detail-view";

function UnitDetailRoute() {
  const params = useParams<{ unitId: string }>();
  return <UnitDetailView unitId={params.unitId} />;
}

export default function UnitDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 sm:p-8">
          <output className="text-muted-foreground text-sm">
            Loading unit...
          </output>
        </main>
      }
    >
      <UnitDetailRoute />
    </Suspense>
  );
}
