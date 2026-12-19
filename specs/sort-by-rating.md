# Sort the list by rating

## Goal

A user can order their media list by rating, so the best-rated items come first (or last). Without sorting, the list stays as it is today.

## Behavior

Done when:

- `GET /media` accepts two optional query parameters: `sortBy` and `order`.
- `sortBy` accepts only `rating`.
- `order` accepts `asc` or `desc`.
- `sortBy=rating` without `order` behaves as `order=desc`: the highest ratings come first.
- `sortBy=rating&order=asc` puts the lowest ratings first.
- Items without a rating come last, for both `asc` and `desc`.
- Items with the same rating (and items without a rating) keep the default order: newest first.
- Without `sortBy`, the list is newest first, as before this feature. The response and all existing behavior stay the same.
- A valid `order` without `sortBy` is ignored. The list is newest first.
- A value of `sortBy` or `order` that is not allowed answers 400, in the same error format as an invalid `status`. This holds also when `order` comes without `sortBy`: the value is always checked.
- The allowed values are lower case only: `rating`, `asc`, `desc`.
- An empty value (`sortBy=`, `order=`), a value in another letter case (`sortBy=Rating`) and a repeated parameter (`sortBy=rating&sortBy=rating`) are not allowed values. Each answers 400.
- Sorting works together with the `status` filter and with pagination. The filter applies first, then the whole result is sorted, then the page is taken. Page 2 continues the order of page 1.
- With `status=planned` or `status=in_progress`, no item has a rating, so the list stays newest first. The answer is not an error.
- The response format does not change: `items`, `page`, `perPage`, `totalItems`, `totalPages`. No new fields.
- `docs/openapi.yaml` describes `sortBy` and `order` on `GET /media`, with the allowed values, the default, and the 400 response.
- Automated tests cover: both orders, items without a rating coming last, the default order without `sortBy`, a valid and an invalid `order` without `sortBy`, an empty value, a value in another letter case, a repeated parameter, and sorting with `status` and with pagination.

## Edge cases

- All items of the user have no rating: the list is newest first.
- Two items have the same rating: the newer one comes first, in both `asc` and `desc`.
- A page boundary falls inside a group of items with the same rating: no item repeats or goes missing between pages.
- `status=completed` with sorting: every item can have a rating, and the order follows `order`.
- Another user's items never appear and never affect the order (`PRD.md`: ownership).
- An unknown query parameter is still ignored (`PRD.md`).

## Out of scope

- Sorting by other fields (`title`, `createdAt`, `completedAt`). `sortBy` accepts only `rating` for now.
- Filter by type. It is a separate task in `ROADMAP.md`.
- Filter by rating.
- Any change to the response format or to the rules for rating and completion.

## Decisions

These were open questions. The product owner decided them.

- An invalid `order` without `sortBy` answers 400. The value is always checked. Only a valid `order` without `sortBy` is ignored. Reason: the client sees a mistake in the request at once.
- An empty value, a value in another letter case and a repeated parameter answer 400, for both `sortBy` and `order`. Reason: they are not allowed values, as for `status`.
