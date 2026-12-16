import { APP_NAME } from "@stride/types";

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <h1 className="font-semibold text-2xl tracking-tight">
        {APP_NAME} dashboard
      </h1>
      <p className="mt-2 text-muted-foreground text-sm">
        The dashboard is built in Phase 8.
      </p>
    </main>
  );
}
