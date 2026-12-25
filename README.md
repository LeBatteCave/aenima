# Ænima

Invite-only meditation timer and session log, published as a Progressive Web App.

Live app: [aenima.apps.grok.bot](https://aenima.apps.grok.bot)

## What it does

Ænima is a quiet place to time a sit and keep a private log of completed sessions.

- Sign in with a username and password. Usernames may include spaces.
- New people join with the owner's invite code.
- The owner account is `Le Batte Cave`. The published app reads `AENIMA_APP_PASSWORD` for that account.
- The owner can view and regenerate the invite code under Account.
- The owner can add and delete meditation quotes under Account. The quote list starts empty; there are no starter quotes.
- Starting a sit shows a random quote, when any quotes exist, with an "I'm ready!" button. Cancel returns to the timer without starting.
- Timer tab: countdown presets or an open-ended sit, with pause and save. A countdown can play a gentle chime at the end; Test chime checks playback.
- History tab: personal sessions, totals, streak, and a combined all-users meditation total.
- Sessions last up to one year and can be revoked with Sign out or Sign out all devices.
- Home Screen install is supported, with `Æ` icons and a web app manifest.

The interface uses a black theme. Data is stored in Postgres. Passwords are hashed with scrypt. Session tokens are stored as SHA-256 hashes.

## Local development

Requires Node.js.

```bash
npm install
env -u DATABASE_URL npm run dev
```

Without `DATABASE_URL`, local preview uses an embedded PGlite database in `.pglite`. If `AENIMA_APP_PASSWORD` is unset in local preview, a temporary owner password is generated.

```bash
npm run build
npm start
```

`npm run build` also runs `scripts/migrate.mjs` when `DATABASE_URL` is set.

## Environment

| Variable | Purpose |
| --- | --- |
| `AENIMA_APP_PASSWORD` | Owner password for `Le Batte Cave` on first bootstrap |
| `DATABASE_URL` | Postgres connection string |
| `DATABASE_URL_UNPOOLED` | Optional unpooled Postgres URL used by migrations |

Do not commit `.env` files or secret values.

## Layout

- `app/` — Next.js pages and API routes, including owner quote management
- `components/` — sign-in form and the meditation app UI
- `lib/` — auth, users, sessions, quotes, database, rate limits, and chime playback
- `migrations/` — Postgres schema, quote table, owner rename, and starter-quote cleanup
- `public/` — PWA icons, manifest, service worker, and share image
- `cursor-app.json` — published app database declaration
