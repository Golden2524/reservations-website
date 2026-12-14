# ReserveFlow

Project progress and remaining launch dependencies are tracked in [PROJECT_STATUS.md](./PROJECT_STATUS.md). For the architecture and booking-integrity model, see [docs/architecture.md](./docs/architecture.md).

ReserveFlow is a Kuje-first, city-searchable multi-vendor accommodation marketplace for short-let apartments, guest houses, boutique stays, and serviced apartments. Its published frontend and API now support a controlled **Paystack test-mode** booking journey.

## Current frontend experience

- Responsive discovery landing page, mobile navigation, saved-space controls, and role demonstrations
- Live verified catalogue read from the deployed PostgreSQL-backed API, with public search by city or area
- Country-aware host location capture and catalogue filtering; checkout remains NGN-only, and server-side controls prevent non-Nigerian listings from being submitted or published until a multi-currency settlement phase is delivered
- Guest registration and sign-in, using server-issued short-lived bearer tokens
- Verified guest reviews: only the guest attached to a completed reservation can submit one review for that stay
- Personal wallet foundation with immutable ledger entries and owner-issued ReserveFlow Credits; cash funding, transfers, withdrawals, and customer deposits remain locked until a licensed payment-provider and compliance phase is completed
- ReserveFlow Credits can fully confirm a booking from the guest wallet; partial credit/cash splitting is deliberately deferred until the licensed cash-wallet and refund/reconciliation phase
- Abuse protection on sensitive public routes: sign-up, sign-in, password actions, and support requests are rate-limited per source IP; replace this process-local guard with a shared Redis limiter before horizontally scaling the API
- Real unit availability lookup, server-calculated pricing, and 15-minute reservation holds
- Paystack test checkout redirect and webhook-backed post-payment status verification
- A live guest reservation dashboard, showing only the signed-in guest's reservations
- Netlify frontend deployment and Render API deployment

## Product screenshots

<p align="center">
  <img src="./docs/screenshots/homepage.png" alt="ReserveFlow homepage" width="860" />
</p>

<p align="center"><em>Homepage — location, dates, guests, and search controls.</em></p>

| Catalogue | Availability dates |
| --- | --- |
| ![ReserveFlow catalogue](./docs/screenshots/catalogue.png) | ![ReserveFlow availability date selection](./docs/screenshots/availability-calendar.png) |
| Reviewed listing formats and search results. | Date-aware availability selection for a stay. |

| Guest dashboard | Mobile view |
| --- | --- |
| ![ReserveFlow guest dashboard](./docs/screenshots/guest-dashboard.png) | ![ReserveFlow mobile homepage](./docs/screenshots/mobile-homepage.png) |
| Privacy-safe guest reservation workspace. | Responsive homepage at a mobile viewport. |

## Planned production architecture

```text
Netlify React client
        │ HTTPS / bearer token
        ▼
Render Express + TypeScript API ──── Neon PostgreSQL
        │                                  │
        │                                  ├── range exclusion constraint
        ▼                                  ├── transactions + row locks
Paystack checkout + signed webhook         └── idempotency records
```

The original visual showcase cards remain intentionally separate from the live checkout path. Only the clearly labelled Kuje demo catalogue can create a test reservation.

## Backend foundation

The API lives in `api/` and is deliberately organised for the upcoming accommodation modules: identity and roles, host properties, room inventory, availability, reservations, payments, notifications, and administration.

The first PostgreSQL migration is at `api/db/migrations/0001_initial_accommodation_schema.sql`. Its range exclusion constraint prevents overlapping active reservations for the same unit, including concurrent checkout attempts. It also stores idempotency keys for booking requests and payment webhooks.

```bash
cd api
npm install
Copy-Item .env.example .env
npm run dev
```

Once running, `GET /api/v1/health` confirms the API process is alive. `GET /api/v1/health/readiness` confirms that both the API and its booking database are reachable; use this endpoint for external uptime monitoring before launch.

### Database migrations

After adding the Neon `DATABASE_URL` to `api/.env`, apply the versioned PostgreSQL schema with:

```bash
cd api
npm run db:migrate
```

The migration runner stores a checksum for every applied migration and stops if an already-applied migration is modified.

To validate the double-booking protection against the live database without preserving test data:

```bash
npm run db:verify-booking-safety
```

## API contract (in progress)

The initial public discovery endpoints are now available at `/api/v1/properties` and `/api/v1/properties/:slug/availability`. They accept validated date and guest-count queries and read availability from PostgreSQL rather than the frontend mock state.

`POST /api/v1/reservations` creates a 15-minute inventory hold and is idempotent. It requires a bearer token and derives the guest identity from that token; it never trusts a guest ID in the booking request. The PostgreSQL exclusion constraint remains the final guard against double booking.

### Authentication

`POST /api/v1/auth/register` creates a guest account with a bcrypt password hash. `POST /api/v1/auth/login` returns a signed, 15-minute bearer access token. Public registration cannot create host or admin roles; hosts are onboarded through a reviewed business process and administrators are provisioned separately.

`POST /api/v1/auth/resend-verification` safely reissues an email-verification link for an unverified account. It always returns the same accepted response, so it does not reveal whether an email address is registered. The endpoint is rate-limited independently from registration and password-reset requests.

### Host supply workflow

Prospective accommodation vendors submit `POST /api/v1/host-applications`; this does **not** grant host access. After an approved onboarding review creates a verified host profile, the protected `/api/v1/host/properties` routes allow that host to create draft properties, add bookable units with naira pricing, and set blackout dates. Properties stay `DRAFT` until administrative quality and safety review activates them for public discovery.

Administrators use `/api/v1/admin/host-applications` to list, approve, or reject vendor applications. Approval atomically upgrades the reviewed applicant to `HOST` and creates a verified host profile. Availability blocks are checked by both public discovery and reservation creation, and unit row locks serialize a host blackout update against a simultaneous hold request.

### Owner administration

Public registration can only create a `GUEST`. Provision the business owner deliberately, from a secure machine that has the Neon `DATABASE_URL`, after that owner has created an account:

```bash
npm --prefix api run admin:promote -- owner@example.com
```

This promotes only that existing account. Sign out and sign in again, then use **Owner review** in the site navigation to approve host applications and property submissions. Never expose this database credential or make administrative promotion available in the public browser.

Hosts submit a draft property through `POST /api/v1/host/properties/:propertyId/submit`; only an administrator can activate it through the property-review API. Guests can retrieve only their own stays at `GET /api/v1/reservations/mine` and cancel eligible holds, unpaid reservations, or confirmed stays with an immutable cancellation event. Payment refunds are deliberately deferred until the payment-provider milestone, so no refund is promised or processed by this API yet.

Every approval and suspension is recorded in `property_review_events`, preserving the reviewer and decision note for operational auditability.

Host stay operations also enforce the booked dates: a confirmed guest cannot be checked in before the property’s scheduled arrival date, and a checked-in stay cannot be completed before its checkout date. These checks use the operational `Africa/Lagos` calendar rather than relying on a browser clock.

### Payments

`POST /api/v1/payments/checkout` starts a Paystack payment for the signed-in guest's unexpired reservation hold. Charges are calculated only on the server and sent to Paystack in kobo. The endpoint has an idempotency key, so retries reuse the same payment record and provider reference rather than creating a second charge attempt.

`POST /api/v1/payments/paystack/webhook` receives raw Paystack events, validates their HMAC-SHA512 signature, records each provider event once, and confirms the reservation after `charge.success`. `GET /api/v1/payments/:reference` lets only the owning guest read the post-checkout state. The browser redirect is never treated as proof of payment; the signed webhook is authoritative.

If a valid payment arrives after the booking hold has expired, the API records a reconciliation event rather than silently confirming an unavailable unit. An operator must decide the refund or re-accommodation outcome.

Add `PAYSTACK_SECRET_KEY` and an HTTPS `PAYSTACK_CALLBACK_URL` only when ready to test checkout; never expose the secret key in the frontend or commit it.

With a test key only, `npm run payments:smoke-test` initializes one sandbox checkout without opening or paying it, then removes the temporary Neon users, property, unit, reservation, and payment records.

Reservation holds and payment attempts each expire after 15 minutes. `npm run reservations:expire` releases stale inventory; reservation creation also clears expired holds for its requested unit before it attempts an insert. When the API is deployed, this command should run on a scheduled worker every minute.

## Backend deployment

`render.yaml` is a Git-backed deployment blueprint for the Express API. It builds from `api/`, exposes `/api/v1/health`, and keeps every production secret out of Git. In Render, add the Neon `DATABASE_URL` and—only during Paystack testing—the `sk_test_...` secret through the service's environment-variable UI.

The included `free` plan is for development only because free Render web services can sleep while idle. Before accepting real Kuje bookings, use an always-on service and create a scheduled worker that runs `npm run reservations:expire` every minute. After Render gives the API a public HTTPS URL, set Paystack's webhook URL to `https://YOUR-API.onrender.com/api/v1/payments/paystack/webhook`.

## Netlify frontend deployment

`netlify.toml` deploys the Vite app with `npm run build`, publishes `dist`, and rewrites SPA routes to `index.html` to prevent direct-link 404s. In Netlify, import `Golden2524/reservations-website` from GitHub and deploy the `master` branch.

After Netlify gives the site a `https://YOUR-SITE.netlify.app` URL, add it to Render’s `CLIENT_ORIGIN` environment variable as a comma-separated allowed-origin list, for example:

```text
https://golden2524.github.io,https://YOUR-SITE.netlify.app
```

Redeploy the Render service after saving this value. This keeps the booking API reachable only from the approved frontend origins.

## Kuje launch checklist

Do not accept live payments until every item below is complete:

1. Replace demo properties with reviewed, signed local host agreements and verified contact details.
2. Upgrade the API to an always-on plan and run the expiration job every minute.
3. Add password reset, email verification, support contact, privacy policy, terms, and a cancellation/refund policy approved for the business.
4. Complete a full Paystack test transaction and verify the webhook, payment status screen, reservation dashboard, and reconciliation path.
5. Switch from `sk_test_...` to a Paystack live key only after business verification and settlement account configuration are complete.
6. Add monitoring, error alerting, daily database backup/recovery checks, rate limiting, and a support operating procedure.
7. Run a closed pilot with a small group of real Kuje hosts and guests before any 1,000-booking growth target.

For a free, domain-independent monitoring starting point, configure an external HTTP monitor against `https://reserveflow-api-l7bs.onrender.com/api/v1/health/readiness`. It should expect HTTP `200` and alert you on any other response. Move the monitor to the custom API domain when one is introduced.

### Demo inventory

Run `npm --prefix api run db:seed-demo` locally after configuring `DATABASE_URL` to create or update three clearly labelled Kuje **demo** properties. The command is idempotent. This inventory is for software testing only and must be replaced before public launch.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```

The Netlify build publishes the generated `dist` folder and supports direct links through its SPA rewrite rule.
