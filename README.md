# Staywild

Staywild is an India-focused accommodation app for discovering stays, planning group trips and managing unpaid reservations. Guests book in INR. Hosts manage the listings, availability and arrivals for their properties.

## Quick start

Start Docker, then run these commands in PowerShell.

```powershell
git clone https://github.com/Immortal-CyberGuy/StayWild.git
cd StayWild
.\start.ps1
```

Open [Staywild on localhost](http://localhost:3000). The launcher builds the app, starts MongoDB and the API, and waits for service readiness. On a fresh checkout it generates a signing key in the ignored root `.env`. Use `.\start.ps1 -Check` to validate configuration or `docker compose down` to stop the stack and retain its data.

## Requirements

| Run mode | Requirements |
| --- | --- |
| Full stack with Docker | Docker Engine with Linux containers and Docker Compose with `up --wait` support. The launcher uses PowerShell. Compose provides Node.js, MongoDB and Nginx. |
| Local development | Node.js 22.12+ and npm. The live API needs a writable MongoDB replica set or transaction-capable sharded cluster. |
| Frontend demo | Node.js 22.12+ and npm. In `frontend/`, run `npm ci`, then `npm run dev`. The browser offers 12 labelled sample stays when the live catalogue is unreachable. |

## Environment

Compose reads the root `.env` or shell. Native development uses `backend/.env` for the API and `frontend/.env` for Vite.

| Purpose | Keys |
| --- | --- |
| Live reservations | `JWT_SECRET` and `MONGODB_URI`. Compose supplies the database URI and the launcher can generate the secret. |
| Browser and API routing | `VITE_API_URL`, `PORT`, `CLIENT_ORIGINS`, `BEHIND_LOCAL_PROXY`. Defaults cover local development and the supplied Compose stack. |
| Host photo uploads | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. |
| Reservation email | `SMTP_HOST` and `MAIL_FROM` enable email. `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_REQUIRE_TLS` configure the transport. |

The setup guide includes native startup commands, all environment defaults, optional integrations and test commands. [Startup guide](STARTUP.md)

## Features

- **Discovery and comparison.** Search available dates, capacity, nightly budget and host-confirmed practical details. See whole-trip totals, find alternative dates, and share comparisons of up to three stays.
- **Group planning.** Start a shortlist poll, share the results, change your vote and close voting when the group decides.
- **Reservations.** Book against live inventory, cancel before the India-time cutoff, or request new dates and party size. Hosts approve changes against current availability.
- **The stay.** Message the host, download an offline arrival guide with its entrance photo, share an arrival window, and publish a verified review after checkout. Optional email covers confirmations, reminders, accepted changes and guest cancellations.
- **Hosting.** Publish and edit listings, reorder photos, protect booked rates, block or reopen nights on the monthly calendar, and manage daily arrivals and departures across listings.
- **Local discovery.** Browse destination guides and journal articles, save favourites, and keep device-only demo trips separate from live reservations.

## Project structure

```text
backend/              Express API, MongoDB models, transactions, mail worker and tests
frontend/             React and Vite app, bundled photos and Playwright tests
docker-compose.yml    MongoDB replica set, API and web services
start.ps1             PowerShell launcher for the Compose stack
STARTUP.md            Installation, configuration, commands and troubleshooting
RELEASE_COMPARISON.md Original handoff, repairs and shipped features
PROJECT_ANALYSIS.md   Original file-by-file audit and subsequent verification records
```

[Release comparison](RELEASE_COMPARISON.md) · [Technical audit](PROJECT_ANALYSIS.md) · [Photo credits](frontend/public/photos/CREDITS.txt)
