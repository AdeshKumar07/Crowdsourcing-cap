# Challenge Management

## API

All `/api/challenges` routes require a current authenticated account.

- `GET /api/challenges/categories` lists active categories.
- `POST /api/challenges` accepts title, description, category ID, location, and up to 12 tags for CITIZEN accounts. New submissions use `SUBMITTED` and `MEDIUM` priority; the initial history row is created in the same transaction.
- `GET /api/challenges` supports `page`, `pageSize` (max 50), `search`, `categoryId`, `status`, `priority`, `location`, `sort=newest|oldest`, and `mine=true`.
- `GET /api/challenges/:id` returns category, location, public creator name, tags, attachment metadata, and status history. Restricted challenges return 404 to users without visibility.
- `PATCH /api/challenges/:id` permits only title, description, category, location, and tags. Only its creator can edit in `DRAFT` or `NEEDS_INFORMATION`.
- `DELETE /api/challenges/:id` archives the creator's own `DRAFT` or `SUBMITTED` challenge and writes status history transactionally. It never deletes a challenge row.

Citizens can see their own challenges and public `APPROVED`, `IN_PROGRESS`, and `COMPLETED` challenges. Government reviewers and platform administrators can see all challenge records. This module does not implement review decisions or approval transitions.

## Category catalog

The existing category table was empty. Run `npm run db:seed` from `backend/` to idempotently add the initial eight general categories. This adds reference categories only; it creates no test challenges and does not alter schema or migrations. Add or deactivate categories through the Supabase database as the catalog evolves.

## Attachments

The database stores attachment metadata and storage paths only. The current root `.env` has placeholder Supabase Storage URL, bucket, and service role key values, so private file uploads and downloads are not enabled. Configure those three values and create a **private** bucket before enabling upload endpoints. Do not put the service role key in the frontend. No upload route currently pretends that a file was saved.

When configured, the implementation should issue short-lived signed uploads for owner-scoped paths, validate allowed MIME types and a 10 MB maximum, confirm the object exists before inserting metadata, and serve only short-lived signed downloads after checking challenge visibility. Public URLs are not used.
