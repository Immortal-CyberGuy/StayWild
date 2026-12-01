# Staywild

Staywild is an India-focused accommodation marketplace for unpaid reservations. Guests can find and compare stays, reserve dates, contact their host, save arrival instructions and review a completed trip. Hosts manage listings, availability, guest conversations and reservation changes.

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

## Guest and host workflows

| Feature | Where to use it | How it works |
| --- | --- | --- |
| Listing edits | Host dashboard → Manage listing & calendar → Edit listing | Update the title, description, amenities, nightly rate and gallery order. The first photo becomes the cover. Existing reservations retain their booked totals. |
| Practical search filters | Explore stays → Filters | Search by entrance steps, step-free access, pets, backup power, parking distance and Wi-Fi speed. An unspecified value stays unknown. Hosts also supply bed and bedroom counts for comparison. |
| Alternative dates | Search with dates or open a stay | An unavailable date range offers up to three later openings of the same length over the next 90 days. Each shows the trip total and carries the party size forward. |
| Arrival guide | Your trips → Open reservation → Arrival guide | Confirmed guests see the address, coordinates, last turn, parking, check-in window and selected entrance photo until checkout. Download a standalone HTML guide with the photo embedded for offline use. |
| Reservation changes | Open reservation → Reservation changes | Guests propose dates or party size. Hosts can accept or decline, and guests can withdraw a pending request. Acceptance rechecks inventory and preserves the quoted total. |
| Shared shortlists | Your wishlist → Compare and share saved stays | Pick up to three listings. The shareable URL contains the selected listing IDs, dates and party size. Anyone with the link can compare whole-trip prices, availability, beds and practical details. |
| Reservation emails | Backend SMTP settings | Guests receive confirmation, a check-in reminder for bookings made far enough ahead and updates after accepted changes. The host receives a cancellation notice when the guest cancels. |
| Messaging | Either participant → Open reservation → Reservation messages | Only the guest and listing owner have access. The thread refreshes every five seconds while open and supports loading earlier messages. |
| Guest-written reviews | Your trips → Past → Open reservation | The guest can publish one rating and written review after checkout. The listing shows the average, count and latest 50 verified reviews with first names. |
| Host calendar | Host dashboard → Manage listing & calendar → Calendar | View each month’s reservations, block nights with a private note, or reopen dates. Checkout and reopen dates are exclusive. |
| Group polls | Compare two or three live stays → Start a group poll | Share a poll that keeps the shortlist, dates and party size together. Anyone with the link can see the totals. Each signed-in traveller gets one changeable vote. The organizer can close voting and find their recent polls in Your wishlist. |
| Arrival windows | Your trips → Open reservation → Check-in coordination | Guests can share or clear an expected arrival window for check-in day in India time. The host sees it on the reservation and daily board. A change of check-in date clears the old window. |
| Daily host board | Host dashboard → Arrivals and departures | See arrivals and departures across your listings for a selected date. Mark a reservation ready for check-in or clear that status. The guest can see readiness on their reservation. A change of check-in date or party size clears readiness. |

These features use the existing MongoDB and account setup.

## Email setup

Set `SMTP_HOST`, `SMTP_PORT` and `MAIL_FROM` in the backend environment to enable email for new reservation events. Set `SMTP_USER` and `SMTP_PASS` if your provider requires authentication. Use a sender verified with that provider. Port 465 uses implicit TLS. Port 587 uses STARTTLS. For a local mail catcher that accepts plaintext, set `SMTP_REQUIRE_TLS=false`.

With SMTP enabled, the booking transaction also records email jobs in MongoDB. The API checks the queue on startup and every 30 seconds. Delivery failures retry with backoff. The reminder is due at midnight India time one day before check-in and is scheduled when that time is still ahead. Accepted changes replace the old reminder. A process interruption after SMTP accepts a message can cause a duplicate delivery on retry.

## Current limits

Live reservations are unpaid. The underlying wishlist, demo trips and travel preferences stay on the device. Shared comparison links work across devices. Live guest and host workflows require the backend. A downloaded arrival guide remains on the device until its owner deletes it.

## Verification

In `frontend`, run `npm run build`. Install the Playwright browser once with `npx playwright install chromium`, then run `npm run test:e2e`. The browser suite starts its own local Vite server. Three fixture tests exercise the booking handoff, catalogue outage and mobile gallery. To include the guest–host workflow test, install dependencies in both folders and set `TEST_MONGODB_URI` in the same shell before running Playwright. That test starts a real API and uses isolated host, guest and signed-out browser sessions.

In `backend`, run `npm test`. Date and controller tests run without MongoDB. Set `TEST_MONGODB_URI` to a **disposable replica-set server** to include the database-level inventory and feature tests.

```powershell
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/?replicaSet=rs0"
npm test
```

Each integration suite creates a randomly named database and removes it after the run. Tests cover competing reservations, legacy records, blocks, private guide access, changes, review eligibility and a retried email job using an in-memory mail transport. The earlier repository audit and the repair verification record are in the [project baseline](PROJECT_ANALYSIS.md).

## Development seed

`npm run seed` in `backend` requires `ALLOW_DESTRUCTIVE_SEED=true`. On the configured database it deletes **all bookings, users, properties, messages, group polls and queued emails**, then creates a host, a guest and one Mumbai listing. Use a disposable development database. The seeded logins are `host@example.com` / `HostPass123` and `guest@example.com` / `GuestPass123`.
