import { UnitForm } from "@/components/unit-form";

export default function NewUnitPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header>
        <h1 className="font-semibold text-2xl tracking-tight">Add unit</h1>
        <p className="mt-1 text-muted-foreground text-sm">
          Create a unit to hold your topics.
        </p>
      </header>
      <UnitForm mode="create" />
    </main>
  );
}
