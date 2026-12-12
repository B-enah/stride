# Progress

## Phases completed
- **Phase 1 (Scaffold):** DONE.
  - Monorepo with `apps/api` (Express 5 on Bun + Drizzle + Postgres client), `apps/web` (Next.js App Router + Tailwind + shadcn/ui + Biome), and `packages/types` (`@stride/types` + Zod).
  - Shared `check-types` (`tsc --noEmit`) and `lint` (`biome check`) wired through Turborepo.
  - Environment files (`apps/api/.env`, `apps/web/.env.local`) and `.env.example` templates in place; PostgreSQL database `stride` reachable.
  - Verified `pnpm check-types`, `pnpm lint`, `pnpm build`, and `pnpm dev` — both `apps/api` and `apps/web` start and import `APP_NAME` from `@stride/types`.

## Phase in progress
- None (awaiting approval to begin **Phase 2: Database and auth**).

## Decisions made
- **Express 5 on Bun:** `apps/api/src/index.ts` uses `express@^5.3.0` with `cors` (`credentials: true`, `origin: WEB_ORIGIN`) and `express.json()` instead of `Bun.serve`.
- **TypeScript alignment:** Standardized `typescript` (`^5.9.3`) across `apps/api`, `apps/web`, and `packages/types` (replacing the unused root/api `typescript: ^7` peerDependency) so `pnpm check-types` runs cleanly across all 3 workspace packages.
- **Workspace package consumption:** `packages/types` exports `./src/index.ts` via `exports` and `apps/web/next.config.ts` sets `transpilePackages: ["@stride/types"]`.

## Open questions (for Phase 2+)
- Root `/` route behavior (redirect authenticated users to `/dashboard`, unauthenticated to `/login`?).
- Create/Edit Unit UI placement (dialog/modal vs. dedicated route).
- Whether `Settings.currentYear` shares Unit's `1–10` upper bound.
- Whether `code` and `description` normalize empty strings to `null` and can be cleared via `PATCH`.
- Exact shape of `error.details` for `VALIDATION_ERROR`, invalid query-param handling on `GET /api/units`, and whether `GET /api/units/:unitId` / `PATCH /api/units/:unitId` include topic counts.
- Whether sign-up collects display `name` and whether it is editable on `/settings`.
- Preferred directory for the Bruno API collection (e.g., `bruno/` at repo root).
