# Stride — Version 1 Specification

## 1. Overview

Stride is a web app for students to track their learning progress. A student records the course units they take, breaks each unit into topics, and ticks topics off as they learn them. Progress for each unit is calculated from its topics.

Version 1 is used personally by its author but must be built multi-user from the start: every piece of user content belongs to a user, and every query is scoped to the signed-in user. With one user today, nothing changes visibly; when other users are added later, no data migration or rewrite is needed.

### Goals of version 1
- Sign up, log in, log out
- Create, edit and delete units, each filed under a year of study and a semester
- Add, edit, tick and delete topics inside a unit
- A dashboard showing all units grouped by year and semester, with progress for each
- A user-controlled "current year and semester" setting that decides what the dashboard shows first

### Non-goals (deferred, see section 11)
Notes, resource links, study sessions, deadlines, grades, charts and streaks, notifications, sharing, nested subtopics, topic reordering, import/export.

## 2. Technology and repository structure

- Monorepo using Turborepo and pnpm
- apps/api: Express 5 running on Bun, Drizzle ORM, PostgreSQL, Better Auth for authentication
- apps/web: Next.js (App Router), Tailwind, shadcn/ui components, react-hook-form with zod for forms, Biome for linting and formatting
- packages/types: shared zod schemas and TypeScript types, imported by both apps. This is the single source of truth for what valid input and responses look like.
- Language: TypeScript everywhere, strict mode.

## 3. Domain concepts

- **User:** an authenticated person. Managed entirely by Better Auth; Stride never modifies Better Auth's own tables.
- **Unit:** a course unit, for example "Real Analysis". It is a container for topics and belongs to one user, one year of study and one semester.
- **Topic:** a single item to learn inside a unit, for example "Cauchy sequences". Topics are a flat list under a unit; there is no nesting in version 1.
- **Year of study:** a whole number starting at 1 (Year 1, Year 2, ...).
- **Semester:** 1 or 2 within a year.
- **Settings:** per-user preferences. In version 1, only the current year and current semester.

## 4. Data model

All identifiers are text strings, to match the id type Better Auth uses. Every Stride table has an id, a creation timestamp and an updated timestamp. Every Stride table carries the owning user's id.

### Unit
- id
- userId (owner; references the Better Auth user; deleting the user deletes their units)
- title: required, 1 to 200 characters after trimming
- code: optional, up to 32 characters (for example a course code)
- description: optional, up to 2000 characters
- year: required, whole number, at least 1 (the app allows up to 10)
- semester: required, 1 or 2
- createdAt, updatedAt

### Topic
- id
- userId (owner; stored directly on the topic, even though it could be found through the unit, so that every query can use the same simple ownership rule)
- unitId (references the unit; deleting the unit deletes its topics)
- title: required, 1 to 200 characters after trimming
- status: one of "not_started", "in_progress", "completed"; defaults to "not_started"
- position: whole number defining display order within the unit
- completedAt: timestamp, empty unless status is "completed"
- createdAt, updatedAt

### Settings
- id
- userId: unique, one settings record per user
- currentYear: whole number at least 1
- currentSemester: 1 or 2
- createdAt, updatedAt

### Relationships
User has many Units. Unit has many Topics. A User has at most one Settings record. Deleting a unit deletes its topics. Deleting a user deletes everything of theirs.

### Indexes
- Units by (userId, year, semester), for the dashboard
- Topics by (unitId, position), for the unit page
- Topics by userId, for ownership checks

## 5. Business rules and logic

### 5.1 Progress is derived, never stored
A unit's progress is its number of completed topics out of its total topics. No percentage is saved anywhere. The list endpoint computes the two counts in a single database query that includes units with zero topics (a left join with aggregation). The frontend calculates any percentage for display.
- A unit with zero topics has no progress value. Show "No topics yet", not 0% or 100%.
- A group's progress (for a year and semester) is the sum of completed topics divided by the sum of total topics across its units.

### 5.2 Status and completedAt
The server is the only thing that sets completedAt. The client sends a status only.
- Changing a topic to "completed" from any other status sets completedAt to the current time.
- Changing a topic from "completed" to any other status clears completedAt.
- Changing between the two non-completed statuses leaves completedAt empty.
- Setting "completed" on a topic that is already completed changes nothing; the original completedAt is kept.
- Ticking the checkbox in the UI means "completed". Un-ticking means "not_started". "In progress" is chosen through a separate status control on the topic row.
The completedAt history is kept deliberately: it enables progress-over-time charts and streaks in later versions without any data change.

### 5.3 Topic ordering
Each new topic is appended with a position one higher than the current highest position in that unit (the first topic gets position 1). Topics are always returned sorted by position ascending. Positions are not required to be gap-free: deleting a topic leaves a gap, which is harmless. Reordering is deferred, but ordering by position is implemented now.

### 5.4 Ownership and isolation
- Every query on units, topics and settings includes the authenticated user's id as a condition.
- A request for a record that exists but belongs to another user receives the same "not found" response as a record that does not exist.
- The client can never supply userId, completedAt, position, id or timestamps. The server sets all of these.
- When creating a topic, the server confirms the target unit belongs to the user before inserting.

### 5.5 Settings defaults
No settings record is created at sign-up. Reading settings when none exist returns the defaults (year 1, semester 1) without saving them. Updating settings creates the record if missing, otherwise updates it (upsert).

### 5.6 Deletion
- Deleting a unit permanently deletes all of its topics.
- Deleting a topic is permanent.
- There is no soft delete or undo in version 1.

## 6. API specification

All routes are under /api and return JSON. Better Auth is mounted at /api/auth and handles authentication. Every other route requires an authenticated session; without one, the response is 401. Better Auth's handler must be mounted before the JSON body parser, and wildcard routes must use Express 5 syntax. CORS must allow the web app's origin with credentials.

### Error format
Every error uses one shape: an object with a single "error" field containing a code, a human-readable message, and optional details.
- 400 with code VALIDATION_ERROR: the request failed schema validation; details lists the offending fields.
- 401 with code UNAUTHORIZED: no valid session.
- 404 with code NOT_FOUND: the record does not exist or is not the user's.
- 500 with code INTERNAL: unexpected failure; no internal detail leaked.

### Settings
- **GET /api/settings** returns currentYear and currentSemester, or the defaults per 5.5.
- **PATCH /api/settings** accepts currentYear and currentSemester, both required, validated as in the data model. Upserts. Returns the saved settings.

### Units
- **GET /api/units** returns all of the user's units. Optional query filters: year and semester (both numeric, converted from strings). Each item contains: id, title, code, description, year, semester, totalTopics, completedTopics, createdAt, updatedAt. Sorted by year, then semester, then creation time, ascending. Does not include the topics themselves.
- **POST /api/units** accepts title, year and semester (required) and code and description (optional). Returns the created unit with 201. The new unit's counts are zero.
- **GET /api/units/:unitId** returns the unit's fields plus its topics sorted by position. Each topic contains id, unitId, title, status, position, completedAt, createdAt, updatedAt.
- **PATCH /api/units/:unitId** accepts any subset of the create fields. An empty body is a validation error. Returns the updated unit.
- **DELETE /api/units/:unitId** deletes the unit and its topics. Returns 204.

### Topics
- **POST /api/units/:unitId/topics** accepts a title. Creates the topic with status "not_started" and the next position. Returns the topic with 201. Used by the quick-add field.
- **PATCH /api/topics/:topicId** accepts a title, a status, or both; at least one is required. Applies the rules in 5.2. Returns the updated topic.
- **DELETE /api/topics/:topicId** deletes the topic. Returns 204.

Response timestamps are ISO 8601 strings.

## 7. Frontend specification

### 7.1 Routes
- /signup and /login: public pages. After login, redirect to /dashboard. After signup, redirect to /login.
- /dashboard: the home screen (protected).
- /units/[unitId]: unit detail (protected).
- /settings: account basics and the current year and semester setting (protected).
- Unauthenticated visits to protected routes redirect to /login.

### 7.2 Dashboard
- Header with an "Add unit" button and an overall summary: total units, total topics, completed topics.
- Units are grouped under headings of the form "Year N, Semester M".
- The group matching the current year and semester from settings is shown first and expanded. All other groups appear after it in chronological order (year ascending, then semester ascending) and are collapsed by default; the user can expand any of them.
- Each group header shows the group's combined progress, as defined in 5.1.
- Each unit is a card showing title, code if present, a progress bar, and "X of Y topics". A unit with zero topics shows "No topics yet" in place of the bar.
- Clicking a card opens the unit detail page.
- If the user has no units at all, show a friendly empty state with a prompt to add the first unit. If the current group has no units but others do, show an empty prompt inside the current group.

### 7.3 Unit detail
- Shows title, code, description, year and semester, and the unit's progress at the top, with edit and delete actions.
- The topic list is ordered by position. Each row has a checkbox, the title, and a status control. Rows can be edited and deleted.
- A quick-add field sits at the bottom of the list: typing a title and pressing Enter creates the topic immediately and keeps focus in the field so many topics can be entered in a row. Empty submissions are ignored.
- Ticking a checkbox updates the screen immediately (optimistic update), then sends the change. If the request fails, revert the checkbox and show an error message. Progress at the top updates with the checkbox.
- A fully completed unit (at least one topic, all completed) shows a clear completed state.
- A unit with no topics shows an empty state encouraging the user to add topics.

### 7.4 Create and edit unit
- A form with title (required), code, description, year and semester selectors.
- When creating, year and semester default to the user's current settings.
- After creating a unit, navigate to its detail page ready for topic entry.
- Validation uses the shared schemas, with errors shown next to fields.

### 7.5 Deleting
- Deleting a unit requires a confirmation dialog that states the consequence, for example: "This will permanently delete the unit and its N topics."
- Deleting a topic happens immediately, with no confirmation.

### 7.6 Settings
- Select the current year and semester, saved with the settings endpoint.
- Account basics: display name and a log out action.

### 7.7 Data fetching and states
- Every screen handles loading, error and empty states. No silent failures.
- Server data is fetched through a single typed API client that uses the shared response types and parses the standard error shape.
- After any mutation, the affected data is refreshed or updated so the dashboard and unit page never show stale progress.

## 8. Design direction

- Terminal-inspired, minimal interface.
- Catppuccin Mocha dark theme as the colour palette.
- JetBrains Mono as the primary typeface.
- Progress bars and status indicators use palette accent colours consistently: one colour each for not started, in progress and completed.
- Responsive: usable on a phone, since students will tick topics on the go.
- Keyboard-friendly: quick-add by Enter, visible focus states.

## 9. Security and validation

- All input is validated on the server with the shared zod schemas. Client-side validation is a convenience, never a replacement.
- Ownership scoping per 5.4 is applied in every data access function.
- Responses never expose other users' data or internal error detail.
- Session handling is delegated entirely to Better Auth.
- Version 1 uses email and password sign-up. Email verification and password reset are deferred, since they need email delivery to be set up.

## 10. Implementation order and acceptance criteria

Build in these phases. Each phase must be demonstrably working before the next begins.

1. **Scaffold.** Monorepo with apps/api, apps/web, packages/types; shared tooling; environment configuration. Done when both apps start and import from packages/types.
2. **Database and auth.** Better Auth tables, then Stride's Unit, Topic and Settings tables with the constraints and indexes in section 4. Done when migrations apply cleanly and sign-up, sign-in, get-session and sign-out all work against the API.
3. **API foundations.** The requireAuth middleware, the standard error format, a validation helper using the shared schemas. Done when an unauthenticated request to any Stride route returns 401.
4. **Settings endpoints.** Done when defaults are returned with no record and an update persists.
5. **Unit endpoints.** Done when create, list (with counts, including zero-topic units, and filters), get, update and delete work, and a second test user cannot see or change the first user's units (they get 404).
6. **Topic endpoints.** Done when create, update and delete work, status changes follow 5.2 exactly (including keeping the original completedAt), and counts in the unit list reflect changes.
7. **Frontend auth pages.** Signup, login, route protection.
8. **Dashboard.** Grouping, current-group-first behaviour, group and overall progress, empty states.
9. **Unit detail.** Topic list, quick-add, optimistic tick with failure rollback, status control, completed state.
10. **Unit forms, deletion and settings screens.**
11. **Polish.** All loading, error and empty states; responsive check; keyboard behaviour.

An API test collection (Bruno) covering every endpoint, including the cross-user 404 case, should be maintained throughout.

## 11. Deferred to later versions

Topic reordering, nested subtopics, notes and resource links per unit or topic, study session logging, deadlines and exam countdowns, goals and streaks, analytics charts, tags and search, spaced-repetition reminders, grade tracking, import and export, sharing and study groups, notifications, email verification and password reset.

## 12. Assumptions to confirm
- Topic reordering is deferred from version 1.
- Version 1 has email and password sign-up with no email verification or password reset.
- The stack is as listed in section 2.
- Semesters are limited to 1 and 2.
- The first topic in a unit has position 1, and the dashboard shows non-current groups in chronological order after the current one.

## 13. Notes for the implementing agent
- Follow this document exactly. If something is ambiguous or seems wrong, stop and ask rather than guessing.
- All request and response shapes are defined once in packages/types and imported by both apps; do not redefine them.
- Never store a progress percentage; never accept completedAt, userId, position or timestamps from the client.
- Every data access function takes the user id and applies it.
- Implement one phase at a time and verify its acceptance criteria before moving on.