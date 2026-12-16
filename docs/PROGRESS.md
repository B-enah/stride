# Progress

## Phases completed
- **Phase 1 (Scaffold):** DONE.
  - Monorepo with `apps/api` (Express 5 on Bun + Drizzle + Postgres client), `apps/web` (Next.js App Router + Tailwind + shadcn/ui + Biome), and `packages/types` (`@stride/types` + Zod).
  - Shared `check-types` (`tsc --noEmit`) and `lint` (`biome check`) wired through Turborepo.
  - Environment files (`apps/api/.env`, `apps/web/.env.local`) and `.env.example` templates in place; PostgreSQL database `stride` reachable.
  - Verified `pnpm check-types`, `pnpm lint`, `pnpm build`, and `pnpm dev` — both `apps/api` and `apps/web` start and import `APP_NAME` from `@stride/types`.

- **Phase 2 (Database and auth):** DONE.
  - Added Better Auth (`1.7.30`) with `drizzleAdapter` (`pg`), email/password auth enabled, and mounted at `/api/auth/*splat` before `express.json()` in `apps/api/src/index.ts`.
  - Created Better Auth tables (`user`, `session`, `account`, `verification`) in `apps/api/src/db/auth-schema.ts` using `timestamptz` consistently with Stride tables.
  - Created Stride domain tables (`unit`, `topic`, `settings`) in `apps/api/src/db/schema.ts` importing `TOPIC_STATUSES` from `@stride/types`, with `ON DELETE CASCADE` foreign keys, unique `settings.user_id`, DB check constraints (trimmed title lengths `1..200`, `code <= 32`, `description <= 2000`, `unit.year 1..10`, `semester 1..2`, `topic.status`, `topic.position >= 1`, `topic.completed_at` null unless completed, `settings.current_year >= 1`), and Section 4 indexes (`unit_user_year_semester_idx`, `topic_unit_position_idx`, `topic_user_id_idx`).
  - Moved health check to `GET /api/health` returning standard `ApiErrorResponse` on failure (`503` `INTERNAL`).
  - Started Bruno API collection in `bruno/` covering `/api/health` and `/api/auth/*` (`sign-up`, `sign-in`, `get-session`, `sign-out`).
  - Generated and applied migrations `0000_woozy_agent_brand.sql` and `0001_lowly_johnny_blaze.sql` via `drizzle-kit migrate`.
  - Verified `pnpm check-types`, `pnpm lint`, PostgreSQL schema/constraints (`psql \d`), `/api/health`, and live `sign-up`, `sign-in`, `get-session`, and `sign-out` requests.

- **Phase 3 (API foundations):** DONE.
  - Added `requireAuth` middleware (`apps/api/src/middleware/require-auth.ts`): reads the Better Auth session with `auth.api.getSession` and `fromNodeHeaders`, sets `req.user` (`id`, `email`, `name`), or returns `401 UNAUTHORIZED` in the standard error shape.
  - Mounted `requireAuth` on all `/api` routes after `/api/auth/*splat` and `/api/health`. Every other `/api` route, including unknown ones, returns `401` without a session.
  - Added `sendError` (`apps/api/src/lib/errors.ts`) for the standard error format (`{ error: { code, message, details? } }`).
  - Added JSON 404 handlers for unknown `/api` routes (authenticated: `404 NOT_FOUND`) and non-`/api` routes, plus a final error handler: malformed JSON body gives `400 VALIDATION_ERROR` with `details`, and unexpected errors give `500 INTERNAL` with no internal detail.
  - Added validation helper `validate(schema, input)` (`apps/api/src/lib/validate.ts`) for shared zod schemas. On failure it returns `details` as `[{ path, message }]`.
  - Added shared `validationDetailSchema` / `ValidationDetail` in `packages/types`. `apiErrorResponseSchema.details` is optional and open (`unknown`); validation errors send a list of `{ path, message }`.
  - Added Bruno request `bruno/foundations/unauthorized.bru` (unauthenticated `GET /api/settings` expects `401 UNAUTHORIZED`).
  - Verified `pnpm check-types` and `pnpm lint` pass; live checks with curl: unauthenticated `GET /api/settings`, `GET /api/units`, `POST /api/units`, `GET /api/topics/x`, `GET /api/unknown` all return `401 UNAUTHORIZED`; `/api/health` still returns `200`; `/api/auth/get-session` still works; authenticated unknown route returns `404 NOT_FOUND`; malformed JSON returns `400 VALIDATION_ERROR` with `details`; `validate` tested with `topicStatusSchema` for valid and invalid input.

- **Phase 4 (Settings endpoints):** DONE.
  - Added shared schemas in `packages/types`: `settingsInputSchema` (`currentYear` whole number >= 1, `currentSemester` 1 or 2, both required, strict so extra keys such as `userId` fail validation), `settingsResponseSchema` (`currentYear`, `currentSemester`), plus types.
  - Added `apps/api/src/data/settings.ts`: `getSettingsForUser(userId)` filters by `settings.userId` and returns defaults `{ currentYear: 1, currentSemester: 1 }` without saving when no row exists; `upsertSettingsForUser(userId, input)` inserts or updates on conflict of `settings.userId` and returns the saved values.
  - Added `apps/api/src/routes/settings.ts`: `GET /api/settings` returns stored values or defaults; `PATCH /api/settings` validates with `settingsInputSchema` (400 `VALIDATION_ERROR` with field details on bad input) and upserts. Both use only the session user id, never a client-supplied id.
  - Mounted `settingsRouter` in `apps/api/src/index.ts` on `/api` after `requireAuth`.
  - Added Bruno requests `bruno/settings/get-settings.bru` and `bruno/settings/patch-settings.bru`.
  - Verified `pnpm check-types` and `pnpm lint` pass; live checks with curl against a temporary user (deleted after): `GET /api/settings` with no row returned `{ currentYear: 1, currentSemester: 1 }` and 0 settings rows existed after it; `PATCH` `{3,2}` saved and a later `GET` returned `{3,2}`; a second `PATCH` `{4,1}` updated the same single row; missing field, year `0`, semester `3`, and an extra `userId` key each returned `400 VALIDATION_ERROR` with field details; unauthenticated `PATCH` returned `401 UNAUTHORIZED`.

- **Phase 5 (Unit endpoints):** DONE.
  - Added shared schemas in `packages/types`: `unitCreateSchema`, `unitUpdateSchema` (partial, at least one field, empty body fails), `unitFiltersSchema` (`year`/`semester` coerced from query strings), `unitResponseSchema` (unit fields plus `totalTopics` and `completedTopics`, ISO timestamps), `topicResponseSchema`, and `unitDetailResponseSchema` (unit summary plus `topics`), with types. All input schemas are `.strict()`, so extra keys such as `userId`, `completedAt`, `position`, `id` are rejected with `400 VALIDATION_ERROR`.
  - Added `apps/api/src/data/units.ts`: `listUnitsForUser` (one left-join aggregate query with `count(topic.id)` and completed case count; includes zero-topic units; filters by `userId`, `year`, `semester`; sorted by year, semester, createdAt, id), `getUnitForUser` (summary plus topics sorted by position), `createUnitForUser`, `updateUnitForUser`, `deleteUnitForUser`. Every function takes `userId` and applies it. Deletion relies on the existing `ON DELETE CASCADE` on topics.
  - Added `apps/api/src/routes/units.ts`: `GET /api/units` (list + filters), `POST /api/units` (`201`, zero counts), `GET /api/units/:unitId` (unit plus topics), `PATCH /api/units/:unitId`, `DELETE /api/units/:unitId` (`204`). Missing or other-user units return `404 NOT_FOUND` for get, patch and delete.
  - Mounted `unitsRouter` in `apps/api/src/index.ts` on `/api` after `requireAuth`.
  - Added Bruno requests in `bruno/units/` (`create-unit`, `list-units`, `get-unit`, `update-unit`, `delete-unit`; create saves `unitId` for the next requests).
  - Verified `pnpm check-types` and `pnpm lint` pass; live checks with curl against two temporary users (deleted after): create validates input and returns `201` with zero counts; list sorts by year, semester, creation time and filters by `year` and `semester`; invalid query values return `400`; counts reflect topics (tested with 2 topics inserted directly in the database: 2 total, 1 completed; a zero-topic unit shows 0 and 0) and topics come back sorted by position; update persists, clears `code`/`description` with empty string or `null`, rejects an empty body and extra keys; user B sees an empty list and gets `404` for user A's unit on get, patch and delete; user A still sees the unit intact; delete returns `204`, removes its topics (0 left), and a second delete returns `404`; unauthenticated list returns `401`.

- **Phase 6 (Topic endpoints):** DONE.
  - Added shared schemas in `packages/types`: `topicCreateSchema` (title required, trimmed 1..200, strict so extra fields such as `status`, `position`, `completedAt` are rejected) and `topicUpdateSchema` (`title` and/or `status`, at least one, strict), plus types. Responses use the existing `topicResponseSchema`.
  - Added `apps/api/src/data/topics.ts`: `createTopicForUser` confirms the unit is owned by the user before insert, sets status `not_started`, sets position to current max + 1 (first topic = 1), and leaves `completedAt` empty. `updateTopicForUser` loads the user-owned topic, then applies section 5.2 exactly: to `completed` from another status sets `completedAt` to now; from `completed` to another status clears it; between non-completed statuses keeps it empty; already `completed` keeps the original `completedAt` (also when only the title changes). `deleteTopicForUser` deletes by id and user id.
  - Added `apps/api/src/routes/topics.ts`: `POST /api/units/:unitId/topics` (`201`; `404 NOT_FOUND` if the unit is missing or not the user's), `PATCH /api/topics/:topicId`, `DELETE /api/topics/:topicId` (`204`; `404` if missing or not the user's).
  - Mounted `topicsRouter` in `apps/api/src/index.ts` on `/api` after `requireAuth`.
  - Added Bruno requests in `bruno/topics/` (`create-topic`, `update-topic`, `delete-topic`; create saves `topicId`).
  - Verified `pnpm check-types` and `pnpm lint` pass; live checks with curl against two temporary users (deleted after): create returns `201` with trimmed title, position 1, `not_started`, `completedAt: null`, and appends positions 2 and 3; bad/extra create input returns `400`; unit list counts follow creates and status changes; `completed` sets `completedAt`, repeating it or editing only the title keeps the same value, returning to another status clears it, and moving between non-completed statuses keeps it empty; empty `PATCH` body, bad status, extra `position`, extra `completedAt` all return `400`; unit detail topics stay sorted by position; deleting a topic returns `204` and leaves no gap fill (next new topic gets max + 1, tested as position 4 after deleting position 2); user B gets `404` for user A's topics on patch/delete and for creating a topic in A's unit or a missing unit; unauthenticated create/patch/delete return `401`.

- **Phase 7 (Frontend auth pages):** DONE.
  - Added `apps/web/src/lib/api.ts` (`API_URL` from `NEXT_PUBLIC_API_URL`, `readErrorMessage`) and `apps/web/src/lib/auth.ts` (`signUp`, `signIn`) using `fetch` with `credentials: "include"` against `/api/auth/sign-up/email` and `/api/auth/sign-in/email`.
  - Added `apps/web/src/app/signup/page.tsx`: display name, email and password fields; client checks (name required, email has `@`, password at least 8 characters); shows server error text; redirects to `/login` on success.
  - Added `apps/web/src/app/login/page.tsx`: email and password fields; client checks; shows server error text; redirects to `/dashboard` on success.
  - Added `apps/web/src/proxy.ts` (Next.js 16 name for middleware) with matcher `/dashboard/:path*`, `/units/:path*`, `/settings/:path*`. It forwards the request cookies to `GET /api/auth/get-session`; with no valid session it redirects to `/login`.
  - Added minimal protected placeholder pages at `/dashboard`, `/units/[unitId]`, `/settings` (real screens are Phases 8–10) so route protection can be checked for every protected route.
  - Verified `pnpm check-types`, `pnpm lint`, and `pnpm --filter web build` pass. Live checks with curl against dev servers: `/login` and `/signup` return `200`; `/dashboard`, `/units/abc`, `/settings` without a session return `307` to `/login`; a bogus session cookie also returns `307` to `/login`; after API sign-up and sign-in the protected routes return `200`; wrong password returns `401` with `Invalid email or password`. Browser form submit and client-side redirects were not clicked through (no browser available).

## Phase in progress
- None (awaiting approval to begin **Phase 8: Dashboard**).

## Decisions made
- **Express 5 on Bun:** `apps/api/src/index.ts` uses `express@^5.3.0` with `cors` (`credentials: true`, `origin: WEB_ORIGIN`) and `express.json()` instead of `Bun.serve`.
- **TypeScript alignment:** Standardized `typescript` (`^5.9.3`) across `apps/api`, `apps/web`, and `packages/types` (replacing the unused root/api `typescript: ^7` peerDependency) so `pnpm check-types` runs cleanly across all 3 workspace packages.
- **Workspace package consumption:** `packages/types` exports `./src/index.ts` via `exports` and `apps/web/next.config.ts` sets `transpilePackages: ["@stride/types"]`.
- **Drizzle 0.45 relations & schema split:** Separated Better Auth's tables into `apps/api/src/db/auth-schema.ts` (using `relations` from `drizzle-orm` compatible with `0.45.4`) and Stride's tables into `apps/api/src/db/schema.ts`, combining both in `apps/api/src/db/index.ts` and `apps/api/drizzle.config.ts`.
- **Single source of truth & DB checks:** Shared `TOPIC_STATUSES` and `ApiErrorResponse`/`ERROR_CODES` live in `packages/types/src/index.ts`; DB `CHECK` constraints enforce trimmed string bounds and `completed_at` invariant alongside upcoming Zod validation.
- **Bruno collection root:** Placed Bruno collection in `bruno/` at the repository root.
- **Auth gate for Stride routes:** `requireAuth` is mounted once on `/api` instead of per route. Public paths are `/api/auth/*splat` and `/api/health`. New Stride routes are protected automatically.
- **Validation error details:** For `VALIDATION_ERROR`, `error.details` is a list of `{ path, message }`. `path` is the dotted field path, or `"body"` for a malformed JSON body, and `""` for a root-level issue. The shared `apiErrorResponseSchema` keeps `details` open (`unknown`) because the spec does not limit `details` to validation errors. This answers the `error.details` open question.
- **Health route:** `GET /api/health` uses the shared `HealthResponse` shape from `@stride/types`. A failed database check now returns `500 INTERNAL` through `sendError`, per the error statuses in section 6 (was `503`).
- **Validation helper:** `validate(schema, input)` accepts any object with `safeParse` (a zod schema from `@stride/types`). It avoids adding `zod` as a direct dependency of `apps/api`.
- **Settings schemas strict:** `settingsInputSchema` uses `.strict()` so extra client fields (for example `userId`) return `400 VALIDATION_ERROR` instead of being silently ignored.
- **Settings response shape:** Both settings endpoints return only `currentYear` and `currentSemester`, matching section 6. `id`, `userId`, and timestamps stay internal.
- **`Settings.currentYear` upper bound:** `currentYear` has no upper bound in the schema, per the data model ("whole number at least 1"). The open question on sharing Unit's 1–10 bound is still open.
- **Unit single-record shape:** `GET /api/units/:unitId` and `PATCH /api/units/:unitId` both return the unit summary fields (`totalTopics`, `completedTopics` included, same as the list item); `GET` adds `topics`. This answers the open question on topic counts in single-unit responses.
- **Optional unit text fields:** `code` and `description` accept `null` or a blank string; blank strings are stored as `null`. `code` is trimmed. `PATCH` clears a field with `null` or `""`. This answers the open question on clearing them.
- **Invalid unit query parameters:** `year` and `semester` on `GET /api/units` are validated with `unitFiltersSchema`; invalid values return `400 VALIDATION_ERROR` with `details`. Unknown query keys are rejected. This answers the open question on invalid query handling.
- **Empty PATCH body:** `unitUpdateSchema` requires at least one field, so `{}` returns `400 VALIDATION_ERROR` per section 6.
- **Topic schemas strict:** `topicCreateSchema` and `topicUpdateSchema` reject extra fields (`position`, `completedAt`, `userId`, `id`, timestamps) with `400 VALIDATION_ERROR`. `PATCH /api/topics/:topicId` sends 404 `NOT_FOUND` with message `Topic not found` when the topic is missing or belongs to another user.
- **Topic update when status is unchanged:** If `PATCH` sends only a title, or sends the same `completed` status, the existing `completedAt` is kept and the rules of section 5.2 are applied to the resulting status. If the title, status, and `completedAt` would all stay the same, the update writes nothing, so `updatedAt` also stays the same.
- **Topic join scoping:** The topic left join in the unit list and unit summary also filters by `topic.userId`, so counts only include the user's own topics.
- **Topic position locking:** `createTopicForUser` runs in a transaction and locks the user's unit row (`FOR UPDATE`) before reading `max(position)`, so concurrent creates get distinct positions.
- **Sign-up collects display name:** Better Auth requires `name` on sign-up, so the sign-up form collects a display name. Editing the display name on `/settings` stays open for Phase 10.
- **Auth pages use `fetch`, not `better-auth` client:** The web app calls the Better Auth endpoints directly with `credentials: "include"`; the session cookie set by the API is readable by the web server (`proxy.ts`) on `localhost`.
- **Route protection in `proxy.ts`:** Proxy validates the session with `GET /api/auth/get-session` (not only a cookie presence check) and redirects to `/login` on failure. Protected placeholder pages exist for `/dashboard`, `/units/[unitId]`, and `/settings`.
- **No redirect for signed-in users on public pages:** `/login` and `/signup` stay reachable for signed-in users; the spec does not require redirecting them to `/dashboard`.
- **Root `/` redirects to `/signup`:** Opening the web app root sends the user to the signup page.
- **Next.js development indicator hidden:** `devIndicators: false` in `apps/web/next.config.ts` removes the Next.js logo badge from the dev pages. Error badges still appear when there is a problem.

## Open questions (for Phase 3+)
- Create/Edit Unit UI placement (dialog/modal vs. dedicated route).
- Whether `Settings.currentYear` shares Unit's `1–10` upper bound.
- Whether `code` and `description` normalize empty strings to `null` and can be cleared via `PATCH`.
- Exact shape of `error.details` for `VALIDATION_ERROR`, invalid query-param handling on `GET /api/units`, and whether `GET /api/units/:unitId` / `PATCH /api/units/:unitId` include topic counts.
