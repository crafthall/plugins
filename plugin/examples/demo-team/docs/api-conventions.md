# API conventions

- REST over JSON, resource names in plural (`/bookings`, `/classes`).
- Errors: `{ "error": { "code": "...", "message": "..." } }` with the matching HTTP status.
- Every endpoint has a unit test for the success path and each documented error.
- Pagination with `?cursor=` and `limit` (max 100).
