# Staywild from handoff to the current release

At handoff, a guest could find a property and make an unpaid reservation. Today a group can compare three stays, vote on one, book the available nights, coordinate arrival privately and review the completed stay. The host manages that same reservation from a calendar and a daily arrivals board. When two guests request the same listing for the same nights, only one reservation commits.

## Which versions are compared

| Milestone | Evidence | What it represents |
| --- | --- | --- |
| Original handoff | 55 files, snapshot SHA-256 `2e6687a93c1364340a9827294a07b4a8cfd2237fab81de68b9f2aa2c3d149c83` | The workspace arrived without Git metadata. Its original file inventory, observed behavior and test results are preserved in the audit. [Original assessment](PROJECT_ANALYSIS.md#original-audit) |
| First published version | [`b7d5e6f`](https://github.com/Immortal-CyberGuy/StayWild/commit/b7d5e6fe387055e64d4ccdfaedd6bf0d639b276d) | The root commit already contains the reservation repairs, UX work, host dashboard, packaging fixes and regression tests. |
| Guest and host workflows | [`9d08e51`](https://github.com/Immortal-CyberGuy/StayWild/commit/9d08e51a86658f33dbbeddd376e94f6023ce867b) | Ten additions connect discovery, booking, the stay itself and post-checkout feedback. |
| Group planning and daily operations | [`1b0f4a3`](https://github.com/Immortal-CyberGuy/StayWild/commit/1b0f4a3ea4a7e6743f112d7382082e54d2d6e2e6) | Three more additions connect group decisions, the guest’s expected arrival and readiness across a host’s listings. |

The source diff between the first published version and the latest product commit spans **47 files**. The repairs that came before the root commit are documented by the original audit and its repair verification record. [Published source comparison](https://github.com/Immortal-CyberGuy/StayWild/compare/b7d5e6f...1b0f4a3) · [Repair record](PROJECT_ANALYSIS.md#repair-update-1-december-2026)

## What the original already did

The handoff included guest and host registration, password hashing, token-based sign-in, live listing publication, sequential overlap checks, server-calculated totals, and guest bookings and cancellations. It also included 12 sample stays, device-local wishlists and preferences, four destination guides, three journal articles, a host earnings calculator and searchable help. Those capabilities formed the starting point. [Original capability inventory](PROJECT_ANALYSIS.md#what-works-and-where-it-stops)

## Repairs that changed what users can rely on

| At handoff | What changed | What that means in use |
| --- | --- | --- |
| Concurrent booking and withdrawal checked availability in separate reads and writes. | Bookings, changes, blocks and withdrawal coordinate through a write to the same listing within a MongoDB transaction. Legacy active bookings participate. | In the recorded race for the same nights, one guest received confirmation and the other received a conflict. A new guest can still check in on the previous guest’s checkout date. [Inventory regression](backend/tests/inventory.integration.test.js) |
| Discovery dates were a planning note. A default ₹15,000 slider hid valid listings. | Search checks live nights and party capacity. The price cap is opt-in. Dated searches show the full-stay total. | The regression suite takes a ₹24,500-per-night stay through a two-night, three-guest reservation with a ₹49,000 total. [Search-to-booking test](frontend/tests/reservation.spec.cjs) |
| Search, listing detail and sign-in each lost some trip inputs. | Destination, filters and travel selections are reflected in URLs. The booking handoff preserves dates and guests through sign-in. | Guests can finish the reservation they priced without re-entering the trip. [Booking form](frontend/src/components/BookingForm.jsx) |
| A catalogue outage could turn a reachable live listing into a device-only booking. Newly published stays could require a reload. | Each listing’s source determines its booking flow. Publication updates the shared catalogue, reconnection refreshes it, and missing wishlist entries get an individual lookup. | A live detail link still requires a live booking during a catalogue outage. A successful empty catalogue stays empty. [Catalogue state](frontend/src/store.jsx) · [Browser regressions](frontend/tests/reservation.spec.cjs) |
| An ongoing trip still appeared upcoming, and the screen could offer a cancellation the server would reject. | The app separates upcoming, ongoing, past and cancelled trips. The guest UI, demo flow and API use the start of check-in day in India as the cancellation cutoff. | Guests see eligible actions and confirm a cancellation before inventory reopens. [Trip dashboard](frontend/src/pages/Dashboard.jsx) · [Date tests](backend/tests/bookingDates.test.js) |
| Hosts could upload six photos, but guests could see at most three on desktop and one on narrow screens. | The responsive gallery makes every accepted image selectable. Sample and editorial photography ships with the app, with a bundled fallback. | A phone guest can inspect the sixth photo before booking. Search controls, price breakdowns, focus states, form feedback and contrast were also refined. [Mobile gallery regression](frontend/tests/reservation.spec.cjs) · [Photo credits](frontend/public/photos/CREDITS.txt) |
| Hosts had API access to reservations and removal, with no owner workspace. Physical deletion could lose historical listing context. | The host dashboard exposes reservations and withdrawal. An active or future stay prevents withdrawal. Eligible listings are archived, and incomplete Cloudinary cleanup can be retried. | Past trips retain their listing context, and a provider failure leaves the owner a recovery action. [Listing lifecycle](backend/controllers/propertyController.js) |
| Expired sessions and failed requests had inconsistent UI handling. The original API accepted credentials in several request locations and had no sign-in throttling. | The client handles stale sessions centrally, protected routes use bearer headers, origins are configurable, and failed sign-in and registration attempts are rate-limited. | Guests can return to a protected action after authenticating, and the service limits repeated failed attempts per client IP and API process. [API client](frontend/src/api.js) · [Auth routes](backend/routes/authRoutes.js) |
| The API could start listening before MongoDB was ready. Container build contexts could include local environment files and dependencies. | Startup checks the signing key, database topology and model indexes before listening. Compose configures a replica set, health checks, startup ordering and a same-origin API proxy. Both image contexts have ignore files. | An operator can distinguish a working process from an API ready to accept a reservation. The new launcher sets up a persistent local signing key and runs configuration validation before startup. [Server](backend/server.js) · [Compose](docker-compose.yml) · [Launcher](start.ps1) |

## Thirteen additions since the first GitHub baseline

### Choosing a stay

1. **Practical search filters.** Hosts can confirm step-free access, entrance steps, pets, backup power, parking distance and Wi-Fi speed. Guests can filter on the details they depend on. Unspecified details stay visibly unknown. [Listing facts](frontend/src/components/StayFacts.jsx)
2. **Alternative dates.** When a requested range is unavailable, the app checks the next 90 days for up to three openings of the same length, prices them and carries the party size forward. [Availability logic](backend/utils/availability.js)
3. **Shareable shortlists.** A link carries up to three listings, dates and party size. Travellers can compare availability, full trip prices, beds, bedrooms and practical details from another device. [Comparison page](frontend/src/pages/Compare.jsx)
4. **Group polls.** Start a poll from two or three live listings. Each signed-in traveller has one changeable vote. Anyone with the link can see totals. The organizer can close the poll and recover recent polls from their wishlist. [Poll implementation](backend/routes/pollRoutes.js)

### Managing the reservation and the stay

5. **Reservation changes.** Guests can propose new dates or a different party size and see a revised quote. The original booking stays valid while the request is pending. Hosts can decline or accept, and acceptance rechecks inventory and honors the quoted total. [Reservation controller](backend/controllers/stayTools.js)
6. **Private messaging.** The booking guest and listing host share a reservation-specific conversation. It refreshes while open and supports earlier messages. [Conversation](frontend/src/components/Conversation.jsx)
7. **Offline arrival guides.** Confirmed guests can open the exact address, pin, final turn, parking instructions, check-in window and entrance photo until checkout. A downloadable standalone guide embeds the photo for use without a connection. [Arrival guide](frontend/src/components/ArrivalGuide.jsx)
8. **Reservation emails.** Configured SMTP enables guest confirmations, eligible reminders and accepted-change emails, plus a host notice when the guest cancels. Jobs are persisted with booking transactions and retried after temporary failures. [Mail worker](backend/utils/mailer.js)
9. **Verified guest reviews.** The guest can publish one written review and rating after a completed stay. The public listing shows first names, the average rating, the count and up to 50 recent reviews. [Review submission](backend/controllers/stayTools.js) · [Public reviews](frontend/src/components/GuestReviews.jsx)
10. **Shared arrival windows.** The guest can set or clear an expected arrival window in India time. Both participants see it. Moving check-in to another date clears the old arrival window and readiness status. [Check-in coordination](frontend/src/components/ArrivalTiming.jsx)

### Running a hosting operation

11. **Published listing edits.** Hosts can revise titles, descriptions, amenities, nightly rates, practical details, arrival instructions and gallery order. The cover follows the first photo. Confirmed booking totals survive a rate edit, and stale editor submissions are detected. [Listing editor API](backend/controllers/listingTools.js)
12. **Host calendar.** Each listing has a monthly view of reservations and manual blocks. Hosts can attach a private note, reopen dates, and see bookings that cross a month boundary. Search and new reservations honor the same blocked nights. [Host workspace](frontend/src/pages/ManageStay.jsx)
13. **Cross-listing daily board.** Hosts see arrivals and departures across their listings for a selected day, including same-day turnovers. They can mark a reservation ready or clear readiness. The guest sees that update. A changed party size clears the old readiness status. [Daily board](frontend/src/pages/HostDay.jsx)

## Verification and operating scope

| Version | Recorded verification |
| --- | --- |
| Original handoff | 15 backend tests passed. Separate browser and MongoDB exercises reproduced the high-price, stale catalogue, cancellation and partial-outage issues. [Original test record](PROJECT_ANALYSIS.md#tests-and-verification-record) |
| Repaired root commit | 17 backend tests passed with the replica-set test enabled, plus three Playwright tests. At this stage, selected automated accessibility checks reported zero violations across 18 desktop routes and four additional viewport or application states. [Repair verification](PROJECT_ANALYSIS.md#repair-update-1-december-2026) |
| Ten-feature release | 24 backend checks and four Chromium tests passed. A loopback SMTP server accepted a confirmation from the running worker. A mobile guest downloaded an offline guide with its entrance photo embedded. [First release verification](PROJECT_ANALYSIS.md#first-feature-release) |
| Latest product commit | **26 backend checks and four Chromium tests passed**, and the production frontend built. The tests cover concurrent voting, host isolation, stale arrival updates, access rules and the two-account workflow across the live API. [HTTP regression suite](backend/tests/features.integration.test.js) · [Browser workflow](frontend/tests/stay-tools.spec.cjs) |
| Startup and documentation update | The launcher passed real Compose configuration checks with a generated key, a reused key and a shell-supplied key. An incomplete existing environment file was preserved and reported. Vite served the app on loopback and the production build passed. A container cold start remains unverified on this machine because its Docker Desktop engine returned HTTP 500. |

Reservations remain unpaid. Local wishlists, preferences and demo trips stay on the device. Production mail delivery and Cloudinary operations require the operator’s provider accounts. The recorded accessibility checks cover the repaired release and selected rules. The repository supplies a single-node Compose setup for development. Production failover, capacity and provider delivery require deployment-specific verification. [Startup and operating guide](STARTUP.md)
