# Staywild

Staywild is an accommodation discovery and unpaid reservation app. Guests can search by destination, dates, party size and budget, compare trip totals, save stays, book and manage trips. Hosts can publish listings, see their reservations and withdraw eligible stays. The interface includes four destination guides and three journal articles.

## Run the frontend

Use Node.js 22.12 or later. From the repository root, run:

```powershell
cd frontend
npm ci
npm run dev
```

Open the address Vite prints, normally [localhost on port 5173](http://localhost:5173). If the catalogue is unreachable, the browser offers 12 labelled sample stays. Sample trips, wishlists and preferences persist on the device. Sample and editorial photos ship with the application. Live host photos use Cloudinary. Typography has system fallbacks if Google Fonts is unavailable. [Photo credits](frontend/public/photos/CREDITS.txt)

## Docker

1. Set `JWT_SECRET` to a private random value in your shell or a root `.env`. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` to publish photos to your provider.
2. From the root, run `docker compose up --build`. MongoDB initializes a single-node replica set in the named volume. The API waits for a writable primary and index initialization. The frontend waits for API readiness.
3. Open [Staywild on port 3000](http://localhost:3000). Nginx serves the SPA and proxies `/api/` to the backend. The host can also access the API on loopback port 5000. `GET /api/health` reports database connection readiness.

The development Compose configuration retains the existing `airbnb_clone` database and named volume. A single voting member supports transactions and has no failover. Use a managed or multi-member replica set for a deployment that needs high availability.

## Connect the backend

1. Use a MongoDB replica set or a transaction-capable sharded cluster. Atlas replica sets work. For a fresh local development instance, start `mongod --dbpath <your-development-directory> --replSet rs0 --bind_ip localhost`, then run `rs.initiate()` once in `mongosh` and wait for a writable primary.
2. In `backend`, copy `.env.example` to `.env`, set a private `JWT_SECRET`, and set `MONGODB_URI` for this instance. The standalone development configuration uses the `staywild` database. Set `CLIENT_ORIGINS` to the comma-separated origins used by your browser client.
3. Run `npm ci` and `npm run dev`. The API starts on 5000 by default. Set `VITE_API_URL` in `frontend/.env` if the browser needs a different URL. Restart Vite or rebuild after changing this build-time setting.

Protected API endpoints expect an `Authorization: Bearer <token>` header. Authentication throttling is per client IP and per API process. For a distributed deployment use a shared limiter store. Set `BEHIND_LOCAL_PROXY=true` only when the API is reached through one trusted proxy that replaces the forwarded client address. The supplied Compose stack uses this configuration and binds the direct backend port to loopback.

## Pages and features

- Search dates check live inventory. Trip dates and party size follow the guest from search to detail through sign-in. An empty maximum price means any nightly rate. Comparisons with dates use the total for all nights.
- Every live booking uses a transaction that writes to the listing before checking overlap and committing the reservation. Bookings created before this release participate in the same check. Guests can check in on a preceding guest’s checkout date.
- Calendar days and the cancellation cutoff use India time. Future trips can be cancelled until the start of check-in day. The trips view distinguishes upcoming, in-progress, past and cancelled reservations.
- Register with the host option, then open **Host dashboard**. Hosts can upload one to six JPEG, PNG or WebP photos of up to 5 MiB each. Every photo is available in the detail gallery on mobile and desktop.
- Withdrawal blocks new bookings and retains the listing title for past trips. An active or future reservation prevents withdrawal. If Cloudinary cleanup fails after withdrawal, the owner can retry it from the dashboard.
- A sample property always makes a device-only trip. A database-backed property requires a live reservation even when the catalogue is temporarily offline.

## Current limits

Live reservations confirm inventory without collecting payment. Wishlists, demo trips and travel preferences are local to the browser. Messaging, guest-written reviews and a host calendar editor remain outside the current product.

## Verification

In `frontend`, run `npm run build`. Install the Playwright browser once with `npx playwright install chromium`, then run `npm run test:e2e`. These browser tests start their own local Vite server, use fixture API responses and exercise the guest booking handoff, catalogue outage behavior and mobile gallery.

In `backend`, run `npm test`. Date and controller tests run without MongoDB. Set `TEST_MONGODB_URI` to a **disposable replica-set server** to include the database-level inventory test:

```powershell
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/?replicaSet=rs0"
npm test
```

The integration test creates a randomly named database on that server, checks competing confirmations, adjacency, withdrawal, cancellation and legacy reservations, then removes its own database. The earlier repository audit and the repair verification record are in the [project baseline](PROJECT_ANALYSIS.md).

## Development seed

`npm run seed` in `backend` requires `ALLOW_DESTRUCTIVE_SEED=true`. On the configured database it deletes **all bookings, users and properties**, then creates a host, a guest and one Mumbai listing. Use a disposable development database. The seeded logins are `host@example.com` / `HostPass123` and `guest@example.com` / `GuestPass123`.
