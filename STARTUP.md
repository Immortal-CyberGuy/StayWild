# Running Staywild

Use Docker for a full local instance, native Node.js processes for development, or Vite alone to explore the sample catalogue. Commands start at the repository root unless a step names another directory.

## 1. Start the full stack with Docker

**Requirements.** Install Docker Engine with Linux containers and a Compose plugin that supports `docker compose up --wait`. On Windows, start Docker Desktop with a working Linux engine. The included launcher runs with Windows PowerShell or PowerShell 7.

```powershell
git clone https://github.com/Immortal-CyberGuy/StayWild.git
cd StayWild
.\start.ps1
```

The launcher checks Compose, creates a private 32-byte signing key on a fresh checkout, validates the configuration, then runs `docker compose up --build --wait`. It reuses an existing root `.env` or exported `JWT_SECRET`. If you already maintain a root `.env`, put a private `JWT_SECRET` in it. Keep the same key across restarts so existing sessions continue to work.

| Service | Local address or storage |
| --- | --- |
| Web app | [http://localhost:3000](http://localhost:3000). Nginx serves the React bundle and proxies `/api/` to the backend. |
| API readiness | [http://127.0.0.1:5000/api/health](http://127.0.0.1:5000/api/health). A connected API returns HTTP 200 and `{"ready":true}`. |
| Database | The Compose network exposes `mongo:27017` to the API. The `mongo-data` volume stores the `airbnb_clone` database. The health check initializes the single-member replica set `rs0` on first start. |

```powershell
.\start.ps1 -Check
docker compose ps
docker compose logs --tail 100 backend mongo
docker compose down
```

`-Check` performs the same first-run key setup and validates configuration without starting containers. `docker compose down` stops the stack and preserves the named volume. Run the launcher again after changing an environment setting or the application code.

**Without PowerShell.** Set `JWT_SECRET` once in the root `.env` or in your environment, then use the same Compose commands from any shell. On a fresh checkout, a POSIX shell and OpenSSL can create the private file on first use.

```sh
if [ ! -e .env ]; then
  (umask 077 && set -C && openssl rand -hex 32 | sed 's/^/JWT_SECRET=/' > .env)
fi
docker compose config --quiet
docker compose up --build --wait
```

A fresh live database starts with an empty catalogue. Register a host, configure Cloudinary and publish a listing, or use the optional disposable seed below. Register a separate guest to reserve the stay.

## 2. Start the API and web app for development

Use Node.js **22.12 or later** with npm and both committed lockfiles. Use a MongoDB replica set, including a suitable Atlas deployment, or a transaction-capable sharded cluster. The API checks the topology and creates model indexes before it starts listening.

**Database.** If you already have a replica-set URI, continue to the API step. For a fresh local instance, install `mongod` and `mongosh`, then start the database in a dedicated PowerShell terminal.

```powershell
$dbPath = Join-Path $env:LOCALAPPDATA 'Staywild\mongo-dev'
New-Item -ItemType Directory -Path $dbPath -Force | Out-Null
mongod --replSet rs0 --bind_ip localhost --port 27017 --dbpath $dbPath
```

Open `mongosh "mongodb://localhost:27017/?directConnection=true"` in another terminal. Initialize the new set once. Repeat the readiness check until it returns `true`.

```javascript
rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "localhost:27017" }] })
db.hello().isWritablePrimary
```

**API terminal.** Install dependencies and prepare the backend environment from the repository root.

```powershell
cd backend
npm ci
if (-not (Test-Path .env)) {
    node -e "const fs=require('node:fs'); const key=require('node:crypto').randomBytes(32).toString('hex'); fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('replace-with-a-long-random-secret',key),{flag:'wx',mode:0o600})"
}
npm run dev
```

For Atlas or another database, set `MONGODB_URI` in `backend/.env` **before** running `npm run dev`. The template points to the local `staywild` database. The URI’s database user needs permission to read and write application data and create collections and indexes. `npm start` runs the same API without the development watcher. [Backend template](backend/.env.example)

**Web terminal.** Start Vite in a second terminal from the repository root.

```powershell
cd frontend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Open the address printed by Vite, normally [http://localhost:5173](http://localhost:5173). The frontend defaults to `http://localhost:5000/api`. Set `VITE_API_URL` before starting Vite or building the frontend if the API is elsewhere. Add the exact browser origin to `CLIENT_ORIGINS` when using a different port or host. [Frontend template](frontend/.env.example)

**Frontend-only demo.** Run just the web-terminal steps. When the catalogue request fails on initial load, Staywild offers 12 labelled sample stays with bundled photos. Sample trips, wishlists and preferences live in the browser. Live reservations, polls, reviews and host management use the API.

## 3. Configure environment keys

Compose reads a **root `.env`** or exported shell values. Its service definitions set the internal database URI, proxy trust and ports. Native development reads **`backend/.env`** and **`frontend/.env`**. Only the public API URL belongs in the frontend. Local environment files are Git-ignored.

| Key | Used by | Required value or default |
| --- | --- | --- |
| `JWT_SECRET` | API | Required private signing key. The PowerShell launcher creates one for a new Compose checkout. The API rejects the shipped placeholder. |
| `MONGODB_URI` | Native API | Required. The template uses `mongodb://127.0.0.1:27017/staywild?replicaSet=rs0`. The supplied Compose file sets its own internal URI. |
| `PORT` | Native API | Defaults to `5000`. The Compose port mapping and API health check use 5000. |
| `CLIENT_ORIGINS` | API | Comma-separated browser origins including scheme and port. With the setting empty, the native API permits localhost and 127.0.0.1 origins. Compose defaults to `http://localhost:3000`. |
| `BEHIND_LOCAL_PROXY` | API | Defaults off. The exact value `true` enables Express trust for one proxy hop. Compose sets this for the supplied Nginx proxy. |
| `VITE_API_URL` | Browser build | Native default `http://localhost:5000/api`. Compose builds with `/api`. Restart Vite or rebuild the bundle after changing it. |
| `CLOUDINARY_CLOUD_NAME` | API | Cloud name for host photo publishing. |
| `CLOUDINARY_API_KEY` | API | API key for the same Cloudinary account. |
| `CLOUDINARY_API_SECRET` | API | Private secret for uploads and cleanup. Configure all three Cloudinary settings for the host publishing form. |
| `SMTP_HOST` | API mail worker | SMTP server hostname. Set this and `MAIL_FROM` to enable jobs for new reservation events. |
| `MAIL_FROM` | API mail worker | Sender address or display name and address authorized by the mail provider. |
| `SMTP_PORT` | API mail worker | Defaults to `587` with STARTTLS. Port `465` uses implicit TLS. |
| `SMTP_USER` / `SMTP_PASS` | API mail worker | Username and password when the provider requires authentication. |
| `SMTP_REQUIRE_TLS` | API mail worker | Defaults to `true` on non-465 ports. Set `false` for a plaintext local mail catcher. |
| `NODE_ENV` | Container runtime | The backend Dockerfile sets `production`. Local setup needs no override. |
| `TEST_MONGODB_URI` | Backend and browser tests | Optional disposable replica-set URI. Enables database and full-stack regression tests. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE` | Browser tests | Optional absolute path to an installed compatible Chromium executable. Otherwise Playwright uses its managed browser. |
| `ALLOW_DESTRUCTIVE_SEED` | Development seed | Must equal `true` for the reset described below. Leave unset during normal operation. |
| `MONGO_URI` | Development seed | Legacy fallback read only by the seed when `MONGODB_URI` is absent. Use `MONGODB_URI` for the running API. |

**Email timing.** With SMTP enabled, reservation confirmation and notification jobs are recorded in the booking transaction. The API checks the queue at startup and every 30 seconds. A reminder is scheduled for midnight India time one day before check-in when that time is still ahead. Accepted changes replace the old reminder. Failed deliveries retry with backoff. A process interruption after SMTP acceptance can result in duplicate delivery. No payment credentials are required for Staywild’s unpaid reservation flow.

## 4. Verify a checkout

| Directory | Command | What it checks |
| --- | --- | --- |
| Repository root | `.\start.ps1 -Check` | Compose interpolation and service configuration. |
| `backend/` | `npm test` | Date rules, controllers and routes. The replica-set suites also run with `TEST_MONGODB_URI`. |
| `frontend/` | `npm run build` | Production bundle in `frontend/dist/`. |
| `frontend/` | `npx playwright install chromium`, then `npm run test:e2e` | Three fixture-based browser tests. With `TEST_MONGODB_URI` and both projects’ dependencies installed, a fourth test runs guest and host sessions through a real local API. |

For the full test run, set the following in the shell where you run both suites. Use a **disposable** replica-set server. Each integration suite creates and removes its own randomly named database.

```powershell
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0'
npm --prefix backend test
npm --prefix frontend run test:e2e
```

Playwright starts Vite on port 4817. For a manual smoke test, open `/api/health`, book a future stay as a guest, then open the host dashboard in a separate browser session. The reservation should appear on the listing calendar and on the selected arrival day. [Integration tests](backend/tests/features.integration.test.js) · [Browser workflow](frontend/tests/stay-tools.spec.cjs)

## 5. Optional disposable seed

**The seed deletes every user, property, booking, message, poll and mail job in its configured database.** It then creates one Mumbai listing and two development accounts. Run it only against an instance you intend to reset.

For a disposable native instance, run the seed from the repository root.

```powershell
$env:ALLOW_DESTRUCTIVE_SEED = 'true'
try { npm --prefix backend run seed } finally { Remove-Item Env:ALLOW_DESTRUCTIVE_SEED }
```

For a disposable Compose stack, the equivalent command is `docker compose exec -e ALLOW_DESTRUCTIVE_SEED=true backend npm run seed`. The seeded host is `host@example.com` / `HostPass123` and the guest is `guest@example.com` / `GuestPass123`. [Seed implementation](backend/utils/seed.js)

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Configuration validates but containers fail to start | Run `docker version` and `docker compose ps`. The engine must be running. On Windows, check Linux containers and the WSL 2 or virtualization setup, then inspect `docker compose logs mongo backend`. |
| API exits before opening port 5000 | Check the signing key, replica-set URI, writable primary and database permissions. The API waits for the database and indexes before listening. |
| The browser shows the sample catalogue | Check API health, the browser-visible `VITE_API_URL`, and the exact allowed origin. Use **Reconnect** after restoring the API. A healthy empty catalogue is valid. |
| Host publishing or email delivery fails | Check the corresponding server-side integration keys and backend logs. After updating settings, restart the native API or rerun the Compose launcher. |
| A test suite skips its live scenarios | Export `TEST_MONGODB_URI` in the test shell and install both projects’ dependencies. The address `mongo:27017` belongs to the Compose network. Use a host-reachable test replica set for tests run on your machine. |
