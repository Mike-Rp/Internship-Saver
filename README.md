# Internship Saver

**Every internship application. One calm place.**

A personal internship application tracker for students navigating their internship search. Save opportunities, organize applications, track progress, and keep follow-ups and notes together in a clean, responsive workspace.

Designed around a calm interface with an orange accent, light and dark themes, and smooth interactions across desktop and mobile.

> **Frontend prototype:** This project uses sample data and simulated login. There is no backend, database, or real authentication. Workspace data resets when the page is refreshed.

## Features

- **Dashboard** — Application totals, response and interview rates, activity, monthly goals, and upcoming deadlines.
- **Application tracking** — Search and filter applications, switch between list and kanban views, and drag cards between stages.
- **Guided application form** — Add or edit the role, application source, progress, notes, and screenshots through a five-step flow.
- **Application details** — Review status history, contact details, attachments, and follow-up dates.
- **Notes and quick capture** — Save links, text, and screenshots; pin, duplicate, and organize opportunities before applying.
- **Move notes to applications** — Prefill an application from a saved opportunity and mark the original note as applied.
- **Image viewer** — Browse screenshots with swipe navigation, arrow keys, and zoom.
- **Personalization** — Edit the demo profile, adjust the application goal, and choose light, dark, or system appearance.
- **CSV export** — Download application records from Settings. Notes and image attachments are excluded.
- **Responsive interactions** — Desktop panels, mobile bottom sheets, safe-area spacing, and reduced-motion support.

Application stages: **Saved · Applied · Interviewing · Offer · Rejected · No reply**

## Tech stack

| Area       | Technology                            |
| ---------- | ------------------------------------- |
| UI         | React 19 and TypeScript               |
| Build      | Vite 8                                |
| Styling    | Tailwind CSS 4 and CSS design tokens  |
| Animation  | Motion                                |
| Icons      | Lucide React and custom platform SVGs |
| State      | React Context                         |
| Navigation | URL hash routes                       |
| Typography | Inter and JetBrains Mono              |
| Tooling    | pnpm and oxfmt                        |

## Getting started

### Requirements

- Node.js **22.12 or newer**
- pnpm **10.34.3**

### Run locally

```sh
git clone https://github.com/Mike-Rp/Internship-Saver.git
cd Internship-Saver
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://localhost:8443**. The development server uses port `8443` by default; set the `PORT` environment variable to override it. If a development server is already running, use that instance.

### Available commands

| Command          | Purpose                                              |
| ---------------- | ---------------------------------------------------- |
| `pnpm dev`       | Start the development server                         |
| `pnpm typecheck` | Check TypeScript types                               |
| `pnpm build`     | Typecheck and generate a production build in `dist/` |
| `pnpm preview`   | Serve the production build locally                   |
| `pnpm format`    | Format project files with oxfmt                      |

## Exploring the demo

The sample workspace belongs to **Mikha Reyes**, a student based in the Philippines. It includes 12 applications and 8 notes, with dates generated relative to today.

- **Login:** Use any valid email and any non-empty password. Enter `wrong` as the password to preview the login error state.
- **Access code:** Enter `INTERN-2026` to reveal the demo profile form.
- **Direct preview:** Open `/#/dashboard`, `/#/applications`, `/#/notes`, or `/#/settings` to enter the sample workspace directly.

Use sample credentials. The login and access-code screens demonstrate interface states; they do not create or authenticate accounts.

## Project structure

```text
src/
  App.tsx                  App composition and route rendering
  main.tsx                 React entry point
  index.css                Design tokens, themes, and shared styles
  components/              Shared UI, forms, details, charts, and image viewer
  lib/
    data.ts                Application models, sample data, and date helpers
    notes.ts               Note models, sample data, and link-preview helpers
    store.tsx              React Context store and navigation
    export.ts              CSV generation and download
  pages/
    Landing.tsx            Marketing page
    Auth.tsx               Simulated login and access-code screens
    Dashboard.tsx          Overview and activity widgets
    Applications.tsx       Search, filters, list, and kanban board
    Notes.tsx              Quick capture and saved opportunities
    Settings.tsx           Demo profile, appearance, goal, and export
public/                    Static assets
index.html                 Page metadata and theme pre-paint script
vite.config.ts             Vite configuration
vercel.json                Vercel build settings
```

## Deploying to Vercel

Import this GitHub repository into Vercel. The included `vercel.json` defines:

| Setting               | Value                                 |
| --------------------- | ------------------------------------- |
| Framework             | Vite                                  |
| Build command         | `pnpm run build`                      |
| Output directory      | `dist`                                |
| Node.js               | 22.x, with a minimum version of 22.12 |
| Environment variables | None required for this prototype      |

Hash navigation keeps app routes within the document URL, so no server-side route rewrite is needed. The production build is independent of Figma Make configuration. Search-engine indexing is disabled in `index.html` for the demo.

## Prototype behavior

- Applications, notes, profile edits, goals, and the demo session are held in memory and reset on refresh.
- Theme preference is saved in browser local storage.
- Uploaded images are local browser previews and are not uploaded to a server.
- Link previews are derived from the URL rather than fetched from the destination website.
- Reminders are shown inside the app; they do not send email or background notifications.
- Companies, contacts, job links, and screenshots in the sample workspace are fictional placeholders.

The frontend-only scope is intentional. Database, authentication, API, and file-storage integrations are outside the current project scope.
