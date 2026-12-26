# Hosting on the home server (free)

Goal: the whole site (front end and API) runs on the always-on HP laptop at home,
costs nothing, and **no router ports are opened**.

```
 Visitor ──HTTPS──▶ Tailscale Funnel edge ══ encrypted tunnel ══▶ tailscaled on the HP
                                                                   │ (outbound connection only)
                                                                   ▼
                                                     node dist/server/index.js  (127.0.0.1:8787)
                                                       ├─ static front end (dist/web)
                                                       ├─ /api/*  (Fastify)
                                                       └─ data/site.db  (SQLite)
```

> Nothing in this guide has been run yet. Going live waits for Uttam's yes.

## Why this setup

| Option | Cost | Address | Notes |
| --- | --- | --- | --- |
| **Tailscale Funnel** (recommended) | Free | `https://<machine>.<tailnet>.ts.net`, stable | No open ports, HTTPS certificate handled for you, works on Windows. Funnel has bandwidth limits, which a portfolio stays far below. |
| Cloudflare quick tunnel | Free | Random `*.trycloudflare.com` | Address changes on every restart; Cloudflare says it is for testing only. Fine for a quick demo. |
| Own domain + Cloudflare Tunnel | Domain is paid (roughly AUD 15–25 a year); tunnel is free | e.g. `uttamdhakal.com` | Optional upgrade later for a branded address. Same app, no code changes. |
| GitHub Pages | Free | `https://cruttam7.github.io/my-website/` | Optional static mirror only. The contact form and live status show as offline there. |

## One-time setup on the HP (Windows)

1. **Install Node.js 22 LTS or newer** (22.13+ is required for the built-in SQLite) and Git.
2. **Get the code and build it** (PowerShell):
   ```powershell
   cd $HOME\Documents
   git clone https://github.com/cruttam7/my-website.git
   cd my-website
   npm ci
   npm run check        # typecheck + tests + build
   copy .env.example .env
   ```
3. **Edit `.env`**: keep `HOST=127.0.0.1`, set `TRUST_PROXY=true`, and set `ADMIN_TOKEN` to a long random value
   (for example the output of `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`).
4. **Start at boot, restart on crash** (Administrator PowerShell):
   ```powershell
   powershell -ExecutionPolicy Bypass -File deploy\windows\register-task.ps1
   powershell -ExecutionPolicy Bypass -File deploy\windows\backup-task.ps1
   ```
   Check it: open `http://127.0.0.1:8787/api/health` on the HP.
5. **Publish it with Tailscale Funnel**:
   - Install Tailscale for Windows and sign in (a free personal account).
   - In an Administrator PowerShell: `tailscale funnel --bg 8787`
   - The first time, Tailscale asks you to allow Funnel for your tailnet in its admin page.
   - `tailscale funnel status` shows the public address, `https://<machine>.<tailnet>.ts.net`.
6. **Power settings**: set the laptop to never sleep when plugged in, and to stay on with the lid closed.

## Day-to-day

| Task | Command |
| --- | --- |
| Update to the latest code | `powershell -File deploy\windows\update.ps1` (pulls, tests, backs up, restarts) |
| Restart the site | Double-click `Restart website.bat`, or change `data\restart.txt` |
| Email me contact messages | Create a Google app password (myaccount.google.com/apppasswords), then put `{"to": "you@gmail.com", "gmail": {"user": "you@gmail.com", "appPassword": "the 16 letters"}}` in `data\email.json`. No restart needed. The file is git-ignored. |
| See logs | `logs\server.log` |
| Read enquiries | Open `/inbox.html` on the site and enter your `ADMIN_TOKEN`. It shows messages, bookings and visit counts. Needs `ADMIN_TOKEN` set in `.env` and a restart. |
| Print flyers | Open `/flyer.html` and press "Print flyer" (A4). The QR code opens the site's main address. |
| Manual backup | `npm run backup` (writes `data\backups\site-YYYY-MM-DD.db`, keeps 14) |
| Stop the public address | `tailscale funnel --https=443 off` |

## Search engines and moving to your own domain

Every page gets its main address (canonical link), sharing tags and, for the demo pages, a "don't list this" tag at build time. The build also writes `robots.txt` and `sitemap.xml`. All of these use the address in `content/site.json`.

When the site moves to its own domain:

1. Change `url` in `content/site.json` (and `SITE_URL` in `.env`, which the server uses in emails).
2. Rebuild and restart, as in Day-to-day.
3. Add the site to Google Search Console and submit `https://<your-domain>/sitemap.xml`.

## Security notes

- The app binds to `127.0.0.1`, so only the tunnel can reach it; it is not visible on the home Wi-Fi or the internet directly.
- Strict security headers (CSP, HSTS, frame blocking) are sent on every response.
- The contact API validates input, limits each visitor to 5 messages per 10 minutes, caps request size at 16 KB, uses a hidden field, a minimum fill time and a link limit for bots.
- Visitor IPs are never stored; only a salted hash, which changes on every restart.
- The admin inbox does not exist unless `ADMIN_TOKEN` (24+ characters) is set, and the token is compared in constant time.
- No email address, phone number or street address is published anywhere on the site. A test enforces this for the profile API.
