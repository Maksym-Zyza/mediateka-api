# mediateka-api

REST API for personal media lists. Express 5, Prisma 7 with SQLite, Zod 4, TypeScript run directly by Node (no build step).

## Docs

- `PRD.md`: product, business rules and open questions. Read it before you change API behavior, validation, access control or the schema, and before you plan a feature.
- `ROADMAP.md`: planned tasks in priority order. Read it when you choose what to work on next or when you plan a feature.
- `docs/openapi.yaml`: the API description (OpenAPI 3.0.3), served at `/docs`. When an endpoint changes, change it in the same task. A test fails when routes in code and description differ.
- `specs/`: one spec per feature. Read the spec of a feature before you plan, build or change it.

## Reuse these

| Need                            | Use                                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| Validate body, query, params    | `validate()` from `src/middleware/validate.ts`, wired in the router                 |
| Require a logged-in user        | `authenticate`, then `getAuthUser(res)` (`src/middleware/authenticate.ts`)          |
| Session cookie                  | `readSessionToken`, `setSessionCookie`, `clearSessionCookie` (same file)            |
| Hash a session token            | `hashToken` (`src/helpers/hash-token.ts`)                                           |
| Status, rating, completion date | `applyCompletionRule` (`src/media/completion-rule.ts`)                              |
| Return a media item             | `mediaSelect` and type `MediaItem` (`src/media/media.service.ts`)                   |
| Media input                     | schemas in `src/media/media.schema.ts`; build new ones from the field schemas there |
| Auth input                      | schemas in `src/auth/auth.schema.ts`                                                |
| Error responses                 | throw `createError(status, message)` or a `ZodError`; `errorHandler` formats it     |
| DB, config, logging             | `prisma` (`src/db/prisma.ts`), `env` (`src/config/env.ts`), `logger`                |

A new environment variable goes into `envSchema` and `.env.example`.

## Checks

Run after a code change:

- `npm run lint`
- `npm run typecheck`
- `npm run format:check`

Tests are Vitest + Supertest files next to the code (`src/**/*.test.ts`).

## Traps

- Relative imports end in `.ts`. Type-only imports use `import type`. Only erasable TypeScript syntax works (no `enum`, `namespace` or parameter properties).
- After `validate()`, read the body from `req.body`, but query and params from `res.locals`.
- Request bodies use `z.strictObject` (unknown fields give 400). The list query uses `z.object` on purpose (unknown params are ignored).
- The database has no CHECK constraints. Every write of `status`, `rating` or `completedAt` goes through `applyCompletionRule`.
- `prisma/seed.ts` repeats the completion rule by hand. Change both together.
- `create` in `media.service.ts` passes one `now` to `createdAt` and `completedAt`. Keep them equal.
- Every media query filters by `userId`. Another user's item answers 404.
- Request logs keep only method, URL and status (`src/app.ts`), which keeps cookies and passwords out.
- `generated/prisma` is generated and gitignored. Change `prisma/schema.prisma`, not the output.
- A new router goes into `apiRouters` in `src/app.ts`, or the route test does not see it. `/docs` is always on and has no session (`specs/api-docs.md`). `docs/openapi.yaml` is read at start: restart after a change.
- `npm run db:reset` deletes all data in `dev.db`.
