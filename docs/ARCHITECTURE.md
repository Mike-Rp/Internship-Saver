# Application boundaries

For stage, date, reminder, and export semantics, see [record rules](DATA_RULES.md).

## Rendering and navigation

`src/main.tsx` mounts `App`. `src/App.tsx` owns the reduced-motion configuration,
the store provider, lazy page loading, and the global form/detail surfaces.
Application pages share `AppShell`; marketing and account pages render outside it.
Navigation uses URL hashes through the store rather than a router package.

The workspace loading state and lazy-page fallback use `WorkspaceSkeleton`.
Workspace load failures expose retry and logout actions. Keep loading and failure
handling separate from empty record lists: an empty list is a successful load.

## State and persistence

`src/lib/store.tsx` exposes React Context state and user-facing operations.
`src/lib/workspace.ts` is the persistence boundary for Supabase records and
attachments. Components should use store operations rather than creating their
own Supabase clients or independently updating persisted collections.

`recordData.ts` normalizes stored JSON into application and note models;
`profile.ts` handles profile settings. `trimFields.ts` trims field edges while
preserving interior multiline content. URL and screenshot helpers validate values
before the forms or persistence code use them.

The note-to-application mapper prepares form values. The database RPC
`create_application_from_note` performs the actual application insert and source
note update together. Changing only the mapper does not change that transaction.

## Temporary browser resources

`useImagePreviews` owns object URLs created for form previews. These are temporary
browser resources, separate from stored attachment paths and signed display URLs.
Do not persist a `blob:` URL as a durable uploaded file reference.

Shared dialog focus handling lives in `useDialogFocus.ts`; overlapping surfaces
share scroll-lock ownership through `bodyScrollLock.ts`. A surface should release
only its own lock, including when another surface stays open.

`useSubmissionGuard` acquires a synchronous lock before React renders pending
state. A failed operation must release the lock and preserve the draft. Form
success animations may intentionally hold the lock until the form resets.

## Checks and limitations

Tests are colocated with the affected helpers and components. See
[verification commands](VERIFYING.md) and [Supabase setup](SUPABASE_SETUP.md).
Mocked persistence tests do not validate deployed Row Level Security policies.
The app loads workspace records at sign-in or refresh; it does not implement
live record synchronization between devices.
