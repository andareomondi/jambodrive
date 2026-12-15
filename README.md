# Cosmara

Car rental, airport pickups, wedding car bookings and the gallery for Cosmara
(Cozy Mobility Tours), at cosmara.co.ke.

## Stack

- Next.js (App Router) and React
- Supabase (Postgres, Auth, Storage, Realtime, pg_cron)
- Tailwind CSS and shadcn/ui components
- Paystack for payments (card, bank, mobile money, USSD)
- Resend for transactional email

## Surfaces

| Surface | Host | Serves |
| --- | --- | --- |
| Main site | `cosmara.co.ke` | Cars, airport pickups, wedding events, tours, customer dashboard |
| Gallery | `gallery.cosmara.co.ke` | Event gallery |
| Admin | `admin.cosmara.co.ke` | Fleet, bookings, users, pickups, gallery (super admins) |
| Operations | `facilitator.cosmara.co.ke` | Deliveries and pickups for drivers and staff (facilitators) |

Routing lives in `lib/routing/surfaces.ts` and `lib/supabase/proxy.ts`.

## Development

```bash
npm install
cp .env.example .env.local   # fill in the values listed below
npm run dev                  # http://localhost:3000, admin at http://admin.localhost:3000
```

### Environment variables

| Name | Used for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Payment settlement and receipts (server only) |
| `NEXT_PUBLIC_ROOT_DOMAIN` | `cosmara.co.ke` in production; unset in development |
| `NEXT_PUBLIC_APP_URL` | Public site URL, used for Paystack callbacks |
| `APP_PUBLIC_URL` | Optional. Overrides the public URL used for redirects |
| `PAYSTACK_SECRET_KEY` | Paystack API calls and webhook signature checks (server only) |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Receipt and transactional email (server only) |

### Paystack webhook

Point the Paystack dashboard webhook at `https://<your-domain>/api/paystack/webhook`.
Payments are recorded from the webhook even if the customer's browser closed
during checkout, so this URL must be reachable in production.

## Architecture: services on subdomains

Cosmara is a group of services. Each service lives on its own subdomain of the root
domain, and every service shares one account, one database and one payment system.

| Surface | Address | Served from |
| --- | --- | --- |
| Group hub, sign-in, customer account | `cosmara.co.ke` | `app/` (root pages) |
| Car hire | `cars.cosmara.co.ke` | `app/cars` |
| Airport pickups | `airport.cosmara.co.ke` | `app/airport-pickup` |
| Wedding transport | `weddings.cosmara.co.ke` | `app/wedding-events` |
| Tours | `tours.cosmara.co.ke` | `app/tours` |
| Gallery | `gallery.cosmara.co.ke` | `app/gallery` |
| Admin | `admin.cosmara.co.ke` | `app/dashboard/admin` |
| Operations | `facilitator.cosmara.co.ke` | `app/dashboard/facilitator` |

- `lib/platform/registry.ts` is the list of services. Add a service with the steps in
  `docs/ADDING-A-SERVICE.md`.
- `lib/platform/routing.ts` and `proxy.ts` map each subdomain to its folder, and redirect
  old root-domain paths (such as `cosmara.co.ke/cars`) to the subdomain.
- Sign-in always happens on `cosmara.co.ke`. The session cookie is scoped to
  `.cosmara.co.ke`, so it works on every service.

### DNS and hosting

Add a wildcard record for `*.cosmara.co.ke` that points at the same host as the root
domain, and add the wildcard as a domain on the hosting platform. New services then need
no DNS changes.

### Local development

Open `http://localhost:3000` for the hub and `http://<subdomain>.localhost:3000` for a
service (for example `http://airport.localhost:3000`). Browsers resolve `*.localhost` to
your machine. Browsers do not share the local session cookie across `localhost` and
`*.localhost`, so sign in again on each host while developing. Production is not affected.

## Scripts

- `npm run dev`, `npm run build`, `npm run start`
- `npm run typecheck`
- `npm run lint`
- `npm test`

## Database

Schema changes live in `supabase/migrations/`. Apply them in order in the Supabase SQL editor or with the Supabase CLI.
