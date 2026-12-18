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

### Accounts and sessions

- Email is unique and stored in lower case.
- A password has at least 8 characters.
- A failed login gives the same answer for an unknown email and a wrong password.
- A session lasts 7 days from login and is not extended.
- Log out ends the current session only, and succeeds without a session.

### Ownership

- All media endpoints require a session.
- Users never see or change each other's items. Another user's item is reported as not found.

### Media items

- Type: `book`, `movie`, `series` or `game`.
- Status: `planned` (default), `in_progress` or `completed`. Any status can change to any other.
- Title: 1 to 100 characters after trimming.
- Rating: optional whole number from 1 to 5.
- Two items with the same title and type are allowed.

### Completion

- Only a `completed` item can have a rating.
- A rating on a `completed` item can be changed but not removed.
- `completedAt` is set by the server when an item becomes `completed`, and stays while it remains `completed`.
- Leaving `completed` clears the rating and `completedAt`.

### List

- Default page size is 20, maximum 100.
- Unknown query parameters are ignored.

## Open questions

Do not treat these as decided. Ask the product owner when a task depends on one.

- Should leaving `completed` keep clearing the rating and date? The current behavior stays for now.
- May a user set `completedAt`, for example for a book read long ago?
- Are there constraints on changes that the code does not show (API response format, new dependencies, migrations)?
