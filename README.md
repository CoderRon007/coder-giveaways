# Coder Community Giveaways

Working name. Two tools in one Coder-branded app (light + dark mode):

- **Spin the wheel**: add names (name, email, Discord), spin live, and it picks a winner for you. Optional self-entry from the portal.
- **Raffles**: multi-day raffles with their own portal, ticket numbers (auto-generated or pick your own), an announced draw time, scheduled email + SMS reminders, and winner alerts.

Every giveaway gets its own portal at `/g/CODE` with a QR code, plus a presenter screen at `/admin/g/CODE/present`.

## Routes

| Route | What |
| --- | --- |
| `/` | Public list of open and recently drawn giveaways |
| `/g/CODE` | Giveaway portal (raffle entry form or live wheel) |
| `/t/TOKEN` | A person's ticket (linked from confirmation messages) |
| `/u/TOKEN` | Stop reminders for that ticket |
| `/admin` | Host dashboard (password) |
| `/admin/g/CODE` | Manage: tickets, reminders, outbox, draw / spin |
| `/admin/g/CODE/present` | Full-screen presenter view |

## How reminders work

- Each raffle can have any number of scheduled reminders (email, SMS, or both) with templates such as `{first_name}`, `{ticket}`, `{draw_time}`, `{link}`.
- New raffles get "1 day before" and "1 hour before" reminders by default. Presets add "2 hours before entries close" and "when the draw starts".
- At the draw (automatic at the announced time, or manual), winners get a "you won" message and everyone else gets a winner alert.
- Vercel Cron calls `/api/cron` every minute to send due reminders and run auto-draws. Normal page traffic also nudges the scheduler as a backup.
- Without provider keys, every message is written to the **Outbox** with status `logged`, so the whole flow can be tested before connecting Resend or Twilio.

## Local development

```sh
npm install
PORT=3003 npm run dev          # API + Vite, local file store in .data/dev.json
BASE=http://localhost:3003 node scripts/seed.js       # demo giveaways
BASE=http://localhost:3003 node scripts/api-test.js   # end-to-end API test
scripts/pg-test.sh             # same test against a throwaway Postgres (docker)
```

Dev admin password: `giveaways` (only when `ADMIN_PASSWORD` is unset and not on Vercel).

## Deploy (Vercel)

1. Import the repo into Vercel (framework preset: Vite).
2. Storage: add **Neon Postgres** (sets `DATABASE_URL`). Tables are created automatically.
3. Environment variables (see `.env.example`):
   - `ADMIN_PASSWORD` (12+ characters)
   - Email: `RESEND_API_KEY`, `EMAIL_FROM` (a sender on a domain verified in Resend), optional `EMAIL_REPLY_TO`
   - SMS: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_MESSAGING_SERVICE_SID` (recommended) or `TWILIO_FROM`
   - Optional: `PUBLIC_URL` (custom domain for links in messages), `CRON_SECRET`
4. Redeploy. The cron in `vercel.json` runs every minute, which needs a Vercel Pro team. On Hobby, change it to a daily schedule and rely on page traffic, or point an external cron at `/api/cron`.

### SMS compliance (US)

Texts only go to people who check "Text me reminders" (unchecked by default) next to the consent line. Twilio Messaging Services handle STOP/HELP automatically. US numbers need A2P 10DLC registration (or a verified toll-free number) before carriers deliver at volume.

## Stack

Vite + React 19 + react-router, plain CSS with the Coder palette and Geist fonts. API is Vercel Node functions in `api/` (shared code in `api/_lib`), Postgres via `pg`. Draws use `crypto.randomInt`; wheel spins are picked on the server and every screen animates to the same result.
