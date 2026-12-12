import { APP_NAME } from "@stride/types";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-semibold tracking-tight">{APP_NAME}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Learning progress tracker scaffold
      </p>
    </main>
  );
}
