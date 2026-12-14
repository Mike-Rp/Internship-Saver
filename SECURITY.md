# Security notes

## Reporting a concern

Do not put passwords, invitation codes, access tokens, signed image URLs, or another
person's application data in public issues. Share a minimal reproduction with the
repository maintainer through a private channel available to you. If GitHub offers
private vulnerability reporting on this repository, use its Security tab. This
document does not promise a response time or a supported release schedule.

## Browser and server boundaries

`VITE_*` values are embedded in the browser bundle. Only the Supabase project URL
and publishable key belong there. Never add a service-role key, database password,
or Supabase management token. Keep local environment files ignored by Git.

Database Row Level Security and private Storage policies enforce account isolation.
Client validation and hidden controls are not authorization boundaries. Preserve
the owner checks in the SQL migrations when changing database access.

Invitation validation before registration is a convenience check. The database
trigger must also validate the invitation when the account is created. Invitation
codes are reusable until an administrator disables them; treat them as private.

Attachments use private storage and temporary signed URLs. Anyone possessing an
unexpired signed URL may be able to read that image. Avoid sharing these URLs in
logs or screenshots of network requests. Deleting a record currently retains
its stored attachments because multiple records may share them.

## Verification limits

Automated tests mock Supabase. They do not prove that a deployed project's Auth
settings, SQL policies, bucket permissions, or redirect allowlist are correct.
Follow the account-isolation smoke test in [the setup guide](docs/SUPABASE_SETUP.md)
against a dedicated test project before deploying database changes.

If a secret is committed, revoke or rotate it at its provider; deleting the file
in a later commit does not remove the secret from Git history.
