# Changes in this pass

## Payments: one engine, one endpoint
- `lib/payments.ts` is the only server code that talks to Daraja or changes a payment record.
  It replaces the old `lib/mpesa/*`, the STK code in three routes, and the STK code in the facilitator action.
- The app calls one endpoint: `POST /api/payments` with `{ action: "initiate" | "status" | "resend", kind, id, phone? }`.
- Two server entry points remain because Safaricom and the scheduler call them: `/api/mpesa/callback` and `/api/mpesa/reconcile`. Both are thin wrappers around the engine.
- Removed: `/api/mpesa/stkpush`, `/api/mpesa/payment-status`, `/api/mpesa/resend`.
- Every Daraja call waits 120 seconds (`DARAJA_TIMEOUT_MS`). A timeout is recorded as "may still be pending", never as a failure.
- The access token is cached for its lifetime instead of being fetched before every payment.
- Daraja timestamps use East Africa Time regardless of server timezone.
- A Daraja result is paid only when M-Pesa reports success for exactly the amount owed. The status check and the callback share that rule.
- Fixed: a wedding quote could not be resent. The resend reset set `payment_status` to `pending`, which the start check refuses.

## Subdomains
- `tours.`, `airport.`, `weddings.` join `gallery.`, `admin.` and `facilitator.` (see `lib/routing/surfaces.ts`).
- Car hire, home, contact and FAQ stay on the root domain.
- All links, sitemap entries and canonical URLs for these services are built with `surfaceUrl()`.

## Sessions
- One auth listener (`AuthProvider`). The duplicate `AuthGuard` is removed.
- Sign-out no longer redirects from the browser. It refreshes the page, and the proxy decides, so public pages never bounce to login.
- A failed session check that is not "no session" no longer logs someone out of ordinary pages. Role-restricted areas keep the strict check.
- Static files pass through the proxy untouched on every host.

## Motion
- `app/template.tsx`: a fade-in on every page change.
- `components/motion/reveal.tsx`: `RevealGroup`, `RevealItem`, `Reveal`. All respect reduced-motion settings.
- Applied to the car grid. Apply it to other lists the same way.

## Removed dead code
Tutorial scaffolding, `hero.tsx` and its logos, `deploy-button`, `env-var-warning`, `auth-guard`, `booking-client`, `testdrive-client`, `badge-status`, `loading-skeleton`, `car-shimmer`, `lib/services/support.ts`, `lib/reports/generate-fleet-report.ts`, `zip_files.py`, `tsconfig.tsbuildinfo`, and the `zod` dependency.

## Setup needed
- DNS: add `tours`, `airport` and `weddings` subdomains (or a wildcard `*.cosmara.co.ke`) pointing at the deployment.
- `NEXT_PUBLIC_ROOT_DOMAIN` must be set to `cosmara.co.ke` in production.
- The payment routes declare `maxDuration` of 180s and reconcile 300s. Both need a host plan that allows that (Vercel Pro or equivalent).
- Schedule `GET /api/mpesa/reconcile` with `Authorization: Bearer $MPESA_RECONCILE_SECRET`, for example every minute.
- Local development: subdomains use `*.localhost`, and cookies are not shared between `localhost` and its subdomains, so sign in again when moving between them.

## Not verified here
- No `npm install` or `next build` was possible in the working environment. The payment engine and the changed server modules were type-checked with stub declarations for uninstalled packages. Every changed file passes a syntax check.
- The wedding and tour reserve functions (`reserve_wedding_event_payment`, `reserve_tour_payment`) are not in the repository. They are called exactly as before.
