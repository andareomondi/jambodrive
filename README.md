# Cosmara (frontend)

Next.js front end for Cosmara (Cozy Mobility Tours), at cosmara.co.ke: car hire, airport pickups,
wedding transport, tours, the gallery and the shop.

All data and logic live in the Django backend (`cosmara-backend`). This app renders pages, calls the
backend, and holds no database of its own. It has no direct connection to Supabase or Paystack.

## Stack

- Next.js (App Router) and React, TypeScript
- Tailwind CSS and shadcn/ui components
- Django REST API (`cosmara-backend`) for data, sign-in, payments, storage and email
- Paystack (through the backend) for payments
- Cloudflare Turnstile on the auth and contact forms
- Resend, for the one email the frontend still sends (role changes)

## Branch and status

Work for the migration is on `feat/migrate-to-django-backend`. It is in step with the backend
`main` branch: every route this app calls exists in the backend. Items not yet verified in a browser or
a production build are listed under "Still to verify" below.

## Surfaces

| Surface | Host | Serves |
| --- | --- | --- |
| Main site | `cosmara.co.ke` | Hub, sign-in, customer dashboard |
| Car hire | `cars.cosmara.co.ke` | `app/cars` |
| Airport pickups | `airport.cosmara.co.ke` | `app/airport-pickup` |
| Wedding transport | `weddings.cosmara.co.ke` | `app/wedding-events` |
| Tours | `tours.cosmara.co.ke` | `app/tours` |
| Gallery | `gallery.cosmara.co.ke` | `app/gallery` |
| Shop | (via hub) | `app/shop` |
| Admin | `admin.cosmara.co.ke` | `app/dashboard/admin` (super admins) |
| Operations | `facilitator.cosmara.co.ke` | `app/dashboard/facilitator` (facilitators) |

Host routing is in `lib/platform/registry.ts` (the list of services), `lib/platform/routing.ts`,
`lib/routing/surfaces.ts` and `proxy.ts`. Add a service with the steps in `docs/ADDING-A-SERVICE.md`.

## How the app talks to the backend

| Layer | Path | Used from | Notes |
| --- | --- | --- | --- |
| Server client | `lib/api/client.ts` (`apiFetch`) | server components, server actions, `lib/services/*` | Forwards the visitor's cookies. Use `auth: true` for signed-in calls. Public reads use `revalidate` for caching. |
| Browser client | `lib/api/browser.ts` (`apiRequest`) | client components, booking draft, related cars | Sends cookies and the `X-CSRF-Token` header on writes. |
| Errors | `lib/api/errors.ts` (`ApiError`) | everywhere | Backend errors are `{error: {code, message, fields}}`. |
| Session | `lib/auth/session.ts` (`getCurrentUser`) | server pages and actions | Reads `/auth/me/`. Returns `null` when signed out. |
| Role gate | `lib/auth/require-role.ts` (`requireRole`) | every privileged server action | The backend checks the role again on every call. |
| Action results | `lib/actions/outcome.ts` (`runAction`, `ActionError`) | server actions | Return `{ok, data}` or `{ok, message}`. |
| Proxy | `proxy.ts`, `lib/auth/proxy.ts` | every request | Refreshes the session cookie and applies host routing. |

### Module map

| Folder | What it does | Calls |
| --- | --- | --- |
| `app/` | Pages and route handlers, one folder per surface | `lib/services`, `lib/actions` |
| `lib/services/` | Read functions: cars, bookings, partner, profile, reviews, gallery, airport pickups, support | `lib/api/client` |
| `lib/actions/` | Server actions for writes and privileged reads (bookings, admin, partner, reviews, storage, shop, tours, weddings, facilitator) | `lib/api/client`, `lib/auth/require-role` |
| `lib/auth/` | Session, role gates, proxy helpers | backend `/auth/*` |
| `lib/booking/` | Booking draft kept across sign-in, conflict messages | `lib/api/browser` |
| `lib/partner/`, `lib/shop/`, `lib/upload-image.ts` | Partner wizard helpers and image uploads (presign, PUT to R2, confirm) | `lib/actions/storage` |
| `hooks/use-mpesa-payment.ts` | Shared payment engine for every service: starts a checkout, polls status, offers resend. Despite the name it runs Paystack checkouts only. | `/bookings/<id>/pay/` and the other per-kind pay routes, `/payments/<kind>/<id>/status/` |
| `components/booking/paystack-payment-dialog.tsx` | The payment dialog every checkout shows | the engine above |
| `hooks/use-polling.ts` | Refreshes admin and facilitator views on a 30-second timer while the tab is visible | `router.refresh()` and server actions |
| `lib/email/` | Shared email layout and the role-change email (`parties.ts`, `resend.ts`, `layout.ts`). Booking emails are not here: the backend sends them. | Resend |
| `lib/notifications/team-alerts.ts` | Team copy of the role-change email | Resend |
| `lib/reports/generate-booking-receipt.ts` | Downloadable PDF receipt | `/bookings/mine/`, `/auth/me/` |

### What the backend does, so the frontend does not

- Sends booking-received, booking-confirmed (receipt), status-change, payment-failed, return, cancel
  and restore emails, and partner emails.
- Confirms bookings and records payments from the Paystack webhook.
- Sets the car's availability from its bookings. Paying no longer writes a car flag.
- Enforces pricing, overlap checks, late-return fees and role rules.

The frontend sends only the role-change email, because the backend does not send it.

## Development

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # http://localhost:3000, admin at http://admin.localhost:3000
```

Run the backend alongside it (see `cosmara-backend/README.md`) and set `NEXT_PUBLIC_API_URL` to its
address, for example `http://localhost:8000`.

### Environment variables

| Name | Where | Used for |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | browser and server | Backend host only, e.g. `https://api.cosmara.co.ke`. `/api/v1` is added in code. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | browser | Google sign-in button. Must match the backend's `GOOGLE_CLIENT_ID`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | browser | Turnstile widget on sign-in, sign-up, password reset and contact forms. |
| `NEXT_PUBLIC_ROOT_DOMAIN` | browser and server | `cosmara.co.ke` in production; `localhost:3000` in development. |
| `APP_PUBLIC_URL` | server | Optional. Overrides the public site URL in redirects and email links. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | server only | The role-change email. Never sent to the browser. |

Removed since the Supabase version: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_APP_URL`. Paystack is called by the
backend only.

### Payments

The frontend never calls Paystack. A checkout starts with a per-kind pay route on the backend, and the
dialog polls `/payments/<kind>/<id>/status/` until the backend reports paid or failed. Paystack's
callback and webhook point at the backend (`api.cosmara.co.ke`), not at this app.

## Scripts

- `npm run dev`, `npm run build`, `npm run start`
- `npm run typecheck`
- `npm run lint`
- `npm test` (Vitest)

## Still to verify

- A production build (`npm run build`) on a machine that can reach Google Fonts.
- A browser pass over every surface, and sign-in on each host.
- Paystack dashboard callback and webhook URLs point at the backend.
- R2 CORS allows PUT from this app's origin, so partner photo uploads work.
- Public images still served from the old Supabase host are migrated (see `cosmara-backend/migration/`).
- The privacy policy still names Supabase as a processor until the database has moved.

## Database

There is no database in this repository. Schema, data and migrations live in `cosmara-backend`
(Django migrations, plus the one-off Supabase import in `migration/`).
