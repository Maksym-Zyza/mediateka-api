# Filter the list by type

## Goal

A user can narrow their media list to one type (book, movie, series or game), for example to see only their movies. Without the filter, the list stays as it is today.

## Behavior

Done when:

- `GET /media` accepts one optional query parameter: `type`.
- `type` accepts one value: `book`, `movie`, `series` or `game` (`PRD.md`: media types).
- With `type`, the list contains only the items of that type.
- Without `type`, the list contains items of all types, as before this feature. The response and all existing behavior stay the same.
- `type` accepts only one type per request. Several types in one request are not supported.
- A value of `type` that is not allowed answers 400, in the same error format as an invalid `status`.
- These values are not allowed, and each answers 400:
  - an empty value (`type=`);
  - a value in another letter case (`type=Movie`);
  - an unknown type (`type=music`);
  - a repeated parameter (`type=movie&type=game`, also `type=movie&type=movie`).
- `type` works together with `status`. An item must match both filters.
- `type` works together with sorting (`sortBy`, `order`) and with pagination. The filters apply first, then the whole result is sorted, then the page is taken. Page 2 continues the order of page 1.
- With `type` and no `sortBy`, the list is newest first (`PRD.md`: list order).
- `totalItems` and `totalPages` count only the items that match the filters.
- When the user has no item of the requested type, the answer is 200 with `items: []`, `totalItems: 0` and `totalPages: 0`. It is not an error.
- The response format does not change: `items`, `page`, `perPage`, `totalItems`, `totalPages`. No new fields.
- `docs/openapi.yaml` describes `type` on `GET /media`, with the allowed values and the 400 response.
- Automated tests cover:
  - each of the four types;
  - no `type` (all types come back);
  - `type` with `status`;
  - `type` with sorting;
  - `type` with pagination, including `totalItems` and `totalPages`;
  - an empty value, a value in another letter case, an unknown type and a repeated parameter (each answers 400);
  - a type the user has no items of (200, empty list);
  - another user's items never appear in the result.

## Edge cases

- The user has no items at all: any valid `type` gives 200 with an empty list.
- `type` and `status` match no common item (for example `type=movie&status=planned` when all movies are completed): 200 with an empty list.
- A page boundary falls inside the filtered result: no item repeats or goes missing between pages.
- Another user's items never appear and never change `totalItems` (`PRD.md`: ownership).
- An unknown query parameter is still ignored (`PRD.md`).
- An invalid `type` answers 400 even when the other parameters are valid.
- A page after the last page (for example `type=movie&page=99`) answers 200 with `items: []`. `totalItems` and `totalPages` still count the whole filtered result. This is the current behavior of the list, and `type` does not change it.

## Out of scope

- Several types in one request. Not planned. Decide the format when a task for it exists.
- Changing how a page after the last page answers.
- Filters by rating, title or dates.
- Any change to the response format, to the rules for rating and completion, or to the database schema.
- A separate endpoint, or counts of items per type.

## Open questions

None.

## Decisions

These were open questions. The product owner decided them.

- A page after the last page keeps the current behavior: 200 with an empty `items`. Reason: it is the existing contract of the list, and a change belongs to a separate task.
- The format for several types in one request is not fixed. Reason: no task needs it now, and a decision without a task goes stale.
