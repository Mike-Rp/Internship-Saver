# Supabase connection

The app uses Supabase Auth, Postgres, and a private Storage bucket. No secret or service-role key belongs in this browser app.

## Project setup

1. Run the SQL files in `supabase/migrations/` in filename order using the project's SQL Editor. Use a dedicated project for Internship Saver: the invitation trigger applies to new accounts in that Supabase project.
2. The first migration displays the initial invitation code. Keep it private and use it on Request access. Codes are reusable until an administrator disables them.
3. Enable the Email provider under Authentication. Keep email confirmation enabled.
4. Under Authentication → URL Configuration, set Site URL to the app's production URL when deployed. During local development use `http://localhost:8443`. Add that local URL and the exact production URL to Redirect URLs so confirmation links can return to the app. Only add preview deployment URLs that you intend to use.
5. Set these values in an ignored `.env.local` or `.env` file next to `package.json`:

   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
   ```

6. Add the same two variables in the Vercel project's environment settings for the environments you use, then rebuild/redeploy. Vite embeds these public connection values at build time. They are protected by database and Storage policies, not by hiding the publishable key.

Changes to local environment files require restarting a running Vite process.

## Data and access

- `profiles`: account name, application goal, and dismissed follow-ups. The email address belongs to Supabase Auth; changes require email confirmation according to the project's Auth settings.
- `applications` and `notes`: UUID identifiers, an owning user, and a JSON record matching the UI model. Each query is scoped to the signed-in user and enforced again by Row Level Security.
- `attachments`: a private bucket. Images are stored under a user UUID folder; signed URLs are generated for display and refreshed while the app is open. PNG, JPEG, WebP, and GIF files up to 5 MB each are supported.
- `private.invite_codes`: administrator-only invitation codes. A database trigger validates the invitation during account creation and removes the code from the new user's metadata. Existing users can still log in after a code is disabled.
- `validate_access_code`: checks a submitted code before showing the account form. It returns only a boolean; invitation records remain private. The account-creation trigger still validates the code again.
- `create_application_from_note`: creates an application and marks its source note Applied in one database transaction.

New accounts start with an empty workspace. No sample records are copied into real accounts. Theme preference remains local to each browser. Data is loaded at sign-in or refresh; this version does not live-sync simultaneous edits between tabs or devices.

Deleted records stop appearing in the app. Attachment objects are retained because notes, duplicates, and applications can share images. Review and remove unreferenced objects separately before storage grows significantly. Failed uploads/writes can also leave unreferenced objects.

## First account and smoke test

1. Open Request access and use the invitation code from the SQL result.
2. Create an account with your real email, then follow the confirmation link if requested.
3. Log in and add an application and a note with a screenshot.
4. Refresh and confirm all records and the image remain.
5. Move the note to Applications; confirm its status changes to Applied.
6. Change the goal, log out, and log back in; confirm the goal and records remain.
7. Use a second account to confirm the first account's records are absent.

Local automated tests cover the app's persistence flow and use mocked Supabase responses. They do not replace these checks against your configured Auth, database, and Storage policies.

## Public archive and approval

After migration 0004, choose a reviewer in Authentication → Users. In the SQL Editor, replace the placeholder below with that account's UID. Running this again replaces the single reviewer. Keep the real UID out of version control.

```sql
insert into private.archive_owner(user_id)
values ('REPLACE_WITH_REVIEWER_UID')
on conflict (singleton) do update set user_id = excluded.user_id;
```

The public page at `#/archive` and the homepage request published entries only. All submissions start pending, including the reviewer's own. Submissions stop if there is no reviewer or 250 entries are waiting. The queue cap and duplicate URL checks are not per-visitor rate limits.

Migration 0005 requires a name or nickname for new submissions. Only the reviewer can read it while the entry is pending. Approval clears the private name and declining deletes the row. Migration 0008 keeps a separate public credit only when the contributor opts in through `submit_credited_listing`. The optional browser copy is independent of public credit and sign-in.

1. On a test project, submit a public link as a guest and confirm it stays off the homepage and public archive.
2. Sign in as the reviewer, open Archive in the workspace (`#/archives`) and select In review. The archive checks for updates every 30 seconds while visible, when returning to the tab and when reconnecting.
3. Approve the test entry and verify its shared link while signed out. Declining removes a pending entry and deleting removes a published one. Both are permanent.
4. Check that another account sees only published entries and cannot moderate. The database checks the reviewer UID on reads and decisions. Browser clients have no direct table access.

## Automated checks

```sh
pnpm test
pnpm build
```

## Managing invitations

Use the Supabase SQL Editor as a project administrator:

```sql
-- Generate a new reusable invitation.
insert into private.invite_codes(code)
values (upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)))
returning code;

-- Review enabled invitations. Do not publish the result.
select code from private.invite_codes where enabled;
```

To disable a code, update its `enabled` field to `false` in the SQL Editor. Never put invitation codes in source files or Vite environment variables.
