# mediateka-api: product requirements

## Product

A REST API to keep a personal list of books, movies, series and games. There is no frontend: clients use HTTP. Each user is one person who keeps their own list. This is a learning project with fictional data. The API runs locally only and is not deployed, so it has no rate limiting. Review this before any deployment, including the open `/docs` page (`specs/api-docs.md`).

## Features

- Accounts: register, log in, log out, see the current user.
- Media items: create, read, update, delete.
- List: newest first, filter by status, pagination.

### Planned

Order and status are in `ROADMAP.md`. Details of behavior are not decided yet.

- API documentation: `docs/openapi.yaml` (OpenAPI) and a Swagger UI page. When an endpoint changes, the description changes in the same task.
- List: sort by rating.
- List: filter by type.

## Business rules

These rules were confirmed by the product owner. Rules found only in the code are in the last section.

### Ownership

- Each user is one person who keeps their own list. Users never see each other's items.

### Media items

- Two items with the same title and type are allowed.

### Completion

- Only a `completed` item can have a rating.
- A rating on a `completed` item can be changed but not removed.

### List

- Unknown query parameters are ignored.

### Deployment

- The API runs locally only. It has no rate limiting, and `/docs` is open and always on.

## Open questions

Do not treat these as decided. Ask the product owner when a task depends on one.

- What should happen to the rating and `completedAt` when an item leaves `completed`? The code now clears both (see "Rules found in the code"). The product owner has not decided this. The current behavior stays for now.
- May a user set `completedAt`, for example for a book read long ago?
- Are there constraints on changes that the code does not show (API response format, new dependencies, migrations)?

## Rules found in the code

The product owner has not confirmed these. They describe what the code does on 2026-12-20. Line numbers can drift when the files change.

### Accounts and sessions

- Email is unique: `prisma/schema.prisma:26`, answer 409 in `src/auth/auth.service.ts:47-54`.
- Email is stored in lower case: `src/auth/auth.schema.ts:3`.
- A password has at least 8 characters: `src/auth/auth.schema.ts:7`.
- A failed login gives the same answer (401) for an unknown email and a wrong password: `src/auth/auth.service.ts:58-70`.
- A session lasts 7 days from login: `src/auth/auth.service.ts:9` and `:32`. It is not extended: `src/auth/auth.service.ts:77-95` never changes `expiresAt`.
- Log out ends the current session only: `src/auth/auth.service.ts:73-75`. It succeeds without a session: `src/auth/auth.controller.ts:29-35`.

### Ownership

- All media endpoints require a session: `src/middleware/authenticate.ts:35-46` (the `authenticate` middleware).
- Another user's item is reported as not found (404): `src/media/media.service.ts:86-93` and `:139-145`.

### Media items

- Type is `book`, `movie`, `series` or `game`: `src/media/media.schema.ts:4`.
- Status is `planned`, `in_progress` or `completed`. The default is `planned`: `src/media/media.schema.ts:14`.
- Any status can change to any other: `src/media/completion-rule.ts:15-44` has no transition limit.
- Title has 1 to 100 characters after trimming: `src/media/media.schema.ts:7`.
- Rating is a whole number from 1 to 5: `src/media/media.schema.ts:9`.

### Completion

- A rating sent for a not `completed` item gives 400: `src/media/completion-rule.ts:22-31`.
- `completedAt` is set by the server when an item becomes `completed`: `src/media/completion-rule.ts:43`. It stays while the item remains `completed`: `src/media/completion-rule.ts:35-41`.
- Leaving `completed` clears the rating and `completedAt`: `src/media/completion-rule.ts:22-33`. This is an open question above.

### List

- The default order is newest first: `src/media/media.service.ts:38`.
- Default page size is 20, maximum 100: `src/media/media.schema.ts:36-37`.
