# Uttam Dhakal · portfolio platform

A self-hosted portfolio: a fast TypeScript front end and a small production-style API, built to run on a
home server and to double as a working example of the systems I build for clients.

**Highlights**

- Separate pages for Home, Demos, Work, Services, About and Contact, sharing one header and footer (`web/partials/`)
- Live preview on the home page: type a business name, pick a trade, and a sample website appears in that style (`web/src/preview.ts`)
- Six working demos (café orders, salon bookings, barber walk-in queue, restaurant table bookings, plumber quotes, care updates): private rooms in SQLite, live updates over server-sent events, QR code for a second screen
- Project case studies (problem, what I did, result)
- "Ask a question" site helper on every page: answers from the site's own words and suggests a package, all inside the visitor's browser, with no AI service, no cost and nothing sent anywhere (`web/src/helper-brain.ts`)
- Contact form backed by a validated, rate-limited JSON API that stores messages in SQLite
- Works on phones, keyboard friendly, no tracking scripts, with a plain-English privacy page

**Stack:** TypeScript · Vite · Fastify · SQLite (`node:sqlite`) · zod · Vitest · GitHub Actions

## Run it locally

Requires Node.js 22.13 or newer.

```bash
npm ci
npm run dev:api     # API on http://127.0.0.1:8787 (terminal 1)
npm run dev:web     # site on http://localhost:5173, proxies /api (terminal 2)
```

Production build:

```bash
npm run check       # typecheck + tests + build
npm start           # serves site + API on http://127.0.0.1:8787
```

## Scripts

| Script | What it does |
| --- | --- |
| `dev:web` / `dev:api` | Dev servers with hot reload |
| `build` | Builds the front end to `dist/web` and the server to `dist/server` |
| `start` | Runs the built server (reads `.env` if present) |
| `test` | Vitest: API, database and front-end unit tests |
| `typecheck` | Strict TypeScript for both front end and server |
| `check` | Everything CI runs |
| `backup` | Consistent SQLite backup to `data/backups/` |

## Configuration

Copy `.env.example` to `.env`. Key settings: `PORT`, `HOST` (keep `127.0.0.1`), `DB_PATH`, `TRUST_PROXY`,
`ADMIN_TOKEN` (enables the read-only inbox), `NOTIFY_WEBHOOK_URL` (optional new-message alert).

## Editing the content

All words on the site live in `content/`:

- `profile.json`: intro, stack, services, work history, training projects, education, links
- `projects.json`: project case studies
- `posts.json`: build-log notes
- `faq.json`: common questions on the services page (the site helper answers from these too)
- `pricing.json`: website packages and starting prices on the services page (the booking form and its emails use the same names)

The server validates these files at startup, so a mistake shows up immediately.

## Docs

- [Architecture and decisions](docs/ARCHITECTURE.md)
- [Hosting on the home server for free](docs/HOSTING.md)

## License

[MIT](LICENSE)
