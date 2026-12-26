# Architecture and decisions

## Overview

One TypeScript codebase, one Node.js process, one SQLite file.

```
web/            Vite front end (no framework): index.html, src/*.ts, styles.css
server/         Fastify API + static file server
  app.ts        builds the app (security headers, rate limits, routes, static files)
  routes/       health, content (projects/posts/profile), contact, admin
  db.ts         SQLite store with versioned migrations (node:sqlite)
  content.ts    loads and validates content/*.json with zod at startup
content/        projects.json, posts.json, profile.json, pricing.json, faq.json: the site's words live here
deploy/windows  scripts to run the site as a boot-time service on the home server
docs/           this file and HOSTING.md
```

The page uses content bundled at build time, so it shows without the API (only the contact form needs it).
After editing `content/`, rebuild the front end.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Status, uptime, runtime, database check. Not cached. |
| GET | `/api/projects?tag=&featured=` | Projects with optional filters, plus the full tag list. |
| GET | `/api/projects/:slug` | One project case study. |
| GET | `/api/posts` | Build-log entries (no bodies). |
| GET | `/api/posts/:slug` | One entry with its body. |
| GET | `/api/profile` | Name, intro, stack, services, work history, education, links. |
| POST | `/api/demo/:kind` | Starts a private demo room (`cafe`, `salon`, `barber`, `restaurant`, `trade`, `care`). |
| GET | `/api/demo/rooms/:room` | The room as it is now. |
| POST | `/api/demo/rooms/:room/actions` | One action. `409` with a plain message if it isn't allowed. |
| GET | `/api/demo/rooms/:room/live` | Server-sent events: every change, straight away. |
| POST | `/api/contact` | `{ name, email, topic, message }` → `201 { ok, id }`. 5 per 10 min per IP. |
| GET | `/api/admin/messages` | Enquiries inbox: `{ total, open, items }`. Bearer token. Exists only when `ADMIN_TOKEN` is set. |
| PUT | `/api/admin/messages/:id/done` | `{ done: boolean }` marks a message replied or not. Bearer token. |
| GET | `/api/admin/visits?days=30` | Daily page-view totals (1–365 days) and the top pages. Bearer token. |

Errors are JSON: `{ "error": "validation_error", "message": "...", "fields": { "email": "..." } }`.

## Decisions

1. **No front-end framework.** The page is mostly content with a few interactive pieces. Vanilla TypeScript keeps
   the JavaScript under 12 KB gzipped and there is nothing to upgrade every six months.
2. **Fastify over Express.** Built-in schema-friendly design, fast, first-class TypeScript, `inject()` for tests without a network.
3. **SQLite via `node:sqlite`.** No database server and no native module to compile on Windows. Backups are a file.
   Trade-off: needs Node 22.13+, and the module is still marked experimental by Node.
4. **Content in JSON, validated at startup.** Editing the site means editing a JSON file; a typo fails the boot
   loudly instead of breaking a page silently.
5. **Same origin for page and API.** No CORS, and the CSP can stay `default-src 'self'` with no inline scripts or styles.
6. **Visit counts without tracking.** The server adds one to a `(day, page)` total for each real page view
   (GET, 200, not a robot or a prefetch). No IP, cookie or visitor id is kept, so there is nothing personal to protect.
7. **Spam checks that cost nothing.** A hidden field, a minimum fill time and a link limit. A bot that trips one gets a
   normal-looking `201` and nothing is saved, so it learns nothing.
8. **Prices filled at build time.** Pages carry markers like `<!--price:bookings-->`; the build fills them from
   `content/pricing.json` and fails on an unknown package, so a page can't drift from the price list.
6. **Tunnel instead of port forwarding.** The home network is never opened; HTTPS comes free with the tunnel.
7. **Honest content only.** No invented testimonials, awards or metrics. Every project is real.

8. **One set of demo rules** (`server/demo/logic.ts`) used by both the server and the browser. The server checks every action;
   if it can't be reached, the same rules run in the browser so a demo never looks broken.
9. **Save first, email second.** Contact messages go to SQLite, then to email from Uttam's own Gmail (an app password, so no outside service sees them). Failed emails are tried again each hour for a week.
10. **The site helper runs in the browser, not on an AI service.** It is a small search over the site's own words
    (`content/faq.json`, `pricing.json`, the services in `profile.json`) plus simple rules that suggest a package.
    A hosted AI model would cost money per question or need an account, and one in the browser or on the home
    laptop would be a big download or too slow on a phone. This way it costs nothing, answers instantly, can only
    repeat what the site says (or say it doesn't know), and nothing the visitor types leaves their device.
    It loads only when someone opens it. Trade-off: it matches words rather than understanding them, so unusual
    questions get "I can't find that" and a link to contact Uttam.

## What I would add next

- Markdown for build-log posts once there are more than a handful.
- A small authenticated admin page instead of reading the inbox with curl.
- Uptime history stored in SQLite so the status panel can show the last 30 days.
