# Internship Saver

React 19, TypeScript, Tailwind CSS 4, and Vite. This version is a frontend demo.

## Local development

Use Node.js 22.12 or newer and pnpm 10.34.3.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The development server uses port 8443 by default. Set `PORT` to override it.

## Checks and production build

```sh
pnpm typecheck
pnpm build
pnpm preview
```

The build runs TypeScript checks before generating `dist/`. Commit `pnpm-lock.yaml` with dependency changes.

## Vercel

Import this project as a Vite app. `vercel.json` sets the build command to `pnpm run build` and the output directory to `dist`. Use Node.js 22.x or newer. No environment variables are required for the current demo.

Navigation uses hash routes such as `/#/applications`, so no server rewrite is needed. The build no longer depends on Figma's hidden configuration or preview plugins. Site metadata lives in `index.html`; demo indexing remains disabled.

## Prototype scope

- Keep this app frontend-only. Do not add a database, auth provider, API, or file storage unless explicitly requested.
- Login and the invitation code are simulated. Direct app links open the dummy Mikha Reyes profile for convenient previews. No passwords are stored or verified.
- Applications, notes, profile, and goals reset on refresh; only theme preference persists.
- Uploaded images use browser object URLs and last for the page session.
- Contacts, companies, links, and sample data are placeholders.
- Reminders currently appear within the app; they do not send email or background notifications.

Settings can export applications as a CSV file. Notes and image attachments are not included in that export.
