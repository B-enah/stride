# Stride

A study planner. The repo holds:

- `apps/api` — Express API on Bun, with Drizzle ORM, PostgreSQL, and Better Auth.
- `apps/web` — Next.js web app.
- `packages/types` — shared types and Zod schemas.

## Setup

Install dependencies with pnpm:

```bash
pnpm install
```

Copy the env templates and fill in the values:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

The API needs a running PostgreSQL database. Set `DATABASE_URL` in `apps/api/.env`.

## Run

Start the API and the web app in dev mode from the repo root:

```bash
pnpm dev
```

The API runs on `http://localhost:4000`. The web app runs on `http://localhost:3000`.

## Database (Drizzle)

Run these commands in `apps/api`. They read `DATABASE_URL` from `apps/api/.env`.

```bash
cd apps/api
pnpm db:generate   # create a migration from schema changes
pnpm db:migrate    # apply migrations
pnpm db:push       # push the schema without a migration file
pnpm db:studio     # open Drizzle Studio
```

### Open Drizzle Studio in a browser

1. Run `pnpm db:studio` in `apps/api`.
2. Open **https://local.drizzle.studio**.

Do not open `http://localhost:4983`: that address returns `404` by design. The Studio page on `local.drizzle.studio` sends requests to the local server on port `4983`.

If the page stays on "Connecting...":

- In Chrome, allow local network access for `https://local.drizzle.studio` in the site settings.
- Or try Firefox.
- If the API runs in WSL, a container, or a remote machine, forward port `4983` to your browser machine.

## Checks

```bash
pnpm check-types
pnpm lint
pnpm build
```
