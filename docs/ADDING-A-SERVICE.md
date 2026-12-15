# Adding a service to Cosmara

This guide is written so that a developer, or an AI assistant working in this repository, can add a new service (for example laundry) without asking how the platform works. Follow the steps in order. Every step names the file to change.

## How the platform works

- One Next.js app and one Supabase database serve every service.
- Each service has its own subdomain: `<subdomain>.cosmara.co.ke`. `cosmara.co.ke` is the group hub, and it hosts sign-in and the shared pages.
- The service registry, `lib/platform/registry.ts`, is the single list of services. The hub, the navigation menu, the sitemap and the routing all read from it.
- A service's pages live in one folder under `app/`, named by its `basePath`. A request to `laundry.cosmara.co.ke/x` is served from `app/laundry/x`. The proxy does this; you never write routing code for a new service.
- One account covers every service. The session cookie is scoped to `.cosmara.co.ke`.
- Payments use one Paystack integration on the root domain. Services never run their own payment code.

## Reserved names

Do not use these as a service key, subdomain or `basePath`: `api`, `auth`, `contact`, `faq`, `terms`, `dashboard` (its sub-folders `admin` and `facilitator` belong to the staff services), `_next`, `cars`, `airport-pickup`, `wedding-events`, `tours`, `gallery`.

## Steps

### 1. Choose the identifiers

- `key`: one lowercase word, for example `laundry`.
- `subdomain`: normally the same as the key.
- `basePath`: the folder under `app/`, with a leading slash, for example `/laundry`.

### 2. Register the service

Edit `lib/platform/registry.ts`:

1. Add the key to `SERVICE_KEYS`.
2. Add an entry to `SERVICES`. Every field is required, because the type checker enforces it.

```ts
laundry: {
  name: "Laundry",
  subdomain: "laundry",
  status: "coming_soon",      // set to "live" when the pages exist and are ready
  basePath: "/laundry",
  tagline: "Collection, washing and delivery",
  description: "Schedule a pickup, track your order and get fresh clothes delivered.",
  listed: true,               // false keeps it off the hub and menus (use for staff tools)
  icon: "shirt",              // see step 3
},
```

Keep `status: "coming_soon"` until the service's pages exist. A coming-soon service appears on the hub as a teaser, and its subdomain is not routed. Change it to `"live"` only when the service's home page works.

### 3. Pick an icon

Icons are keys into `components/platform/service-icons.tsx`. If your icon key is new, import the lucide icon there and add it to the `ICONS` map. Unknown keys fall back to a neutral icon, so this step never breaks the page.

### 4. Build the pages

- The service home page is `app/<basePath>/page.tsx`. Visitors see it at `<subdomain>.cosmara.co.ke/`.
- Sub-pages are folders below it. `app/<basePath>/orders/page.tsx` is served at `<subdomain>.cosmara.co.ke/orders`.
- Set canonical and social URLs with `surfaceUrl`, never with a string:

```ts
import { surfaceUrl } from "@/lib/routing/surfaces";

export const metadata: Metadata = {
  title: "Laundry in Nairobi",
  description: "...",
  alternates: { canonical: surfaceUrl("laundry") },
  openGraph: { url: surfaceUrl("laundry") },
};
```

- Put the service's components in `components/<key>/` and its data access in `lib/services/<key>.ts`, following the car hire or tours service as a model.
- Pages for staff only should set `robots: { index: false, follow: false }` in their metadata.

### 5. Add the database schema

Create a migration in `supabase/migrations/` named `YYYYMMDDHHMMSS_<key>.sql`. Enable row-level security on every new table, and document in the migration which roles may read and write each table.

### 6. Link correctly

- To another service, always use `surfaceUrl(key, path)`. It returns an absolute URL.

```tsx
<Link href={surfaceUrl("cars", `/${car.id}`)}>View car</Link>
```

- Within the same service, relative paths are fine (`href="/orders"`).
- Never write `https://cosmara.co.ke/...` or `cosmara.co.ke/<service>` in code. The root domain is set by `NEXT_PUBLIC_ROOT_DOMAIN`.

### 7. Decide who may see it

- Pages open to signed-out visitors: add the service key to `PUBLIC_SERVICES` in `lib/supabase/proxy.ts`.
- Staff-only areas: add a `ROLE_ROUTES` entry in `lib/supabase/proxy.ts` with the roles allowed. The check runs on every host.
- Signed-in customer pages that are not part of a service belong on the root domain, under `/dashboard`.

### 8. Take payments the existing way

- Never accept an amount from the browser. The server charges the amount stored on the record.
- To take money for a new kind of record, add a `PaymentKind` and a `PAYSTACK_RECORD_CONFIG` entry in `lib/paystack.ts`, describing the table, the status columns and the amount.
- In the UI, follow `components/booking/airport-pickup-client.tsx`: call `useMpesaPayment` and render `PaystackPaymentDialog`.

### 9. Let the platform pick it up

The hub, the navigation menu and the sitemap use the registry automatically. If the service has fixed pages that should be indexed (for example a landing page for a category), add them to `app/sitemap.ts`.

### 10. Verify

Run, in order:

```
npm run typecheck
npm run lint
npm test
npm run build
```

Then open `http://<subdomain>.localhost:3000` locally, sign in once at `http://localhost:3000/auth/login`, and check that the service home, a sub-page and sign-in all behave correctly.

## Rules

- One app, one database, one payment system. Do not create a separate Next.js app, deployment or database for a service.
- Do not import another service's components or its `lib/services` module. Shared code belongs in `lib/` or `components/ui`, `components/layout` or `components/platform`.
- Do not change `lib/platform/routing.ts` to add a service. Routing already works from the registry.
- Do not add per-service DNS records. The wildcard record for `*.cosmara.co.ke` already covers every subdomain.

## Worked example checklist for laundry

- [ ] `laundry` added to `SERVICE_KEYS` and `SERVICES` (`status: "coming_soon"`)
- [ ] `shirt` icon added to `service-icons.tsx`
- [ ] `app/laundry/page.tsx` with metadata using `surfaceUrl("laundry")`
- [ ] `components/laundry/`, `lib/services/laundry.ts`, migration in `supabase/migrations/`
- [ ] Links to other services use `surfaceUrl`
- [ ] Access rules decided in `lib/supabase/proxy.ts`
- [ ] Status changed to `"live"` when ready
- [ ] `typecheck`, `lint`, `test` and `build` pass
