# API documentation

## Goal

A reader who has no access to the code can learn what every endpoint accepts and returns. The reader gets this from a machine-readable OpenAPI description and from a Swagger UI page.

## Behavior

Done when:

- `docs/openapi.yaml` describes every endpoint of the API: the four under `/auth` and the five under `/media`.
- Each endpoint lists its request (body, query or path parameters) and its responses, including the error responses 400, 401 and 404.
- The 400 response shows the error format: a `message` and an `errors` object keyed by field.
- Every endpoint also lists the 500 response, with the same `{ message }` shape. It is described once and shared.
- The description is written in English, in OpenAPI 3.0.3.
- Every endpoint has schemas for its request and responses. Examples exist for `POST /auth/login`, `POST /media` and the 400 response.
- Field descriptions state the business rules from `PRD.md`: allowed types and statuses, title length, rating range, rating only on `completed`, `completedAt` set by the server, default page size 20 and maximum 100.
- The session cookie `session` is described as the way to authenticate. The description marks which endpoints need it.
- A Swagger UI page is served at `/docs` and shows the description.
- The raw file is served at `/docs/openapi.yaml`.
- `/docs` and `/docs/openapi.yaml` answer without a session.
- `/docs` is always on. No setting turns it off, in any environment.
- A user can log in through the API, then use "Try it out" in the Swagger UI page on endpoints that need a session.
- The "Docs" section of `CLAUDE.md` says that `docs/openapi.yaml` must be updated when an endpoint changes.
- The description names the demo user from the seed data, and the example for `POST /auth/login` uses it.
- An automated test fails when a route (method and path) exists in the API but not in the description, or the other way round.

## Edge cases

- An endpoint without a session answers 401. The description shows this for every `/media` endpoint and for `GET /auth/me`.
- `POST /auth/logout` succeeds without a session. The description shows this.
- Another user's media item answers 404. The description shows 404 for the item endpoints.
- Unknown query parameters on the list are ignored. The description does not present them as errors.
- `/docs` and `/docs/openapi.yaml` are not listed in the description. They are service pages, not part of the API.
- An unknown route answers 404 in the code. The description does not describe it, because it is not an endpoint.
- A route that appears only in the code, or only in the description, makes the test fail. The failure names the route.

## Out of scope

- Planned list features (sort by rating, filter by type). Their description arrives in the task that adds them.
- Checking fields, schemas or examples against the code. The test covers routes only.
- A switch to turn `/docs` off.
- Rate limiting and other protection of `/docs`.
- Any change to the behavior of the API itself.

## Open questions

None. The API runs locally only (`PRD.md`). Review "`/docs` is always on" before any deployment.
