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

## Second pass

### Payment reservation (no database functions required)
- Wedding quotes and tours are reserved in code, not through database functions. The engine runs a compare-and-swap update: it applies only if the attempt count, payment status and workflow status still match the values it read. Two requests cannot reserve the same attempt.
- The reserve steps no longer need the caller's session. The engine uses the service role after its own ownership and role checks.
- Note: `reserve_tour_payment` exists in `20261201000000_tours.sql` and is now unused, so it can be dropped. `reserve_wedding_event_payment` is not in the repository at all.

### Customer dashboard
- Tour requests are now shown. Customers could not read them before. `20261205000000_customer_tour_requests.sql` adds a select policy so customers can read their own rows. The dashboard query names its columns and leaves out `admin_notes`. Note that the policy allows a customer to read `admin_notes` on their own rows through the API, so the notes are hidden in the UI only. Move them to a separate admin-only table if that ever matters.
- The dashboard is organised by service: car hire, airport transfers, wedding transport and tours. Each has a table with expandable rows, a status badge, and the one action the record allows (pay, retry, waiting, agreement or contact support).
- Pay and retry work for car hire, airport transfers and wedding quotes from the dashboard. Each goes through a confirm-the-number step, then the same payment engine as the booking flow.
- Tabs are keyboard-navigable and deep-linkable with `?service=`. Tabs needing attention show a dot.

### Motion and UX (visual design unchanged)
- Service tabs use a shared sliding indicator. Panels cross-fade. Table rows stagger in and expand in place.
- The payment dialog cross-fades between processing, waiting, success and failed.
- Every button gives press feedback.
- `app/dashboard/loading.tsx` shows a skeleton while data loads.
- Home-page sections fade up as they scroll into view.
- Everything respects the user's reduced-motion setting.

## Paystack checkout opens in the app
- Paystack's checkout opens as a popup over the page (`lib/paystack-inline.ts`, Paystack inline v2). The customer no longer leaves the site.
- The payment hook (`hooks/use-mpesa-payment.ts`) opens the popup instead of redirecting. Its dialog steps aside while the popup is open. Polling and the realtime listener keep running, so the outcome still settles the record.
- Popup outcomes: a completed payment shows "Confirming it with Paystack" until the record is confirmed. A closed popup shows a failure with a retry. A popup that cannot open shows the reason.
- Retries (`resend`) also return the checkout link, so they open the popup too.
- Car hire booking (`components/cars/car-details-client.tsx`) uses the same popup, with a new "confirming" step.
- The server callback URL is unchanged, so any redirect Paystack still makes settles and returns to the dashboard.

## Business reminder bar and slow-network notice: small screens
- Business reminder bar: now part of the page flow below the navbar. It no longer covers the top of the page, and its message wraps instead of truncating. The "View" and dismiss buttons stay together on phones, and dismiss is no longer nested inside a link. It also reloads on sign-in and sign-out.
- Slow-network notice: sits above the floating help button (no overlap on 320px screens) and is announced by screen readers. It appears 8 seconds after the first request stalls. Previously, every new request restarted the timer, so frequent payment polling could keep the notice from appearing.

## Customer-facing errors reach the toast
- Next.js hides the message of any error thrown from a Server Action in production, so expected failures (sign-in, validation, unavailable routes) showed a generic digest message.
- `lib/actions/outcome.ts`: `runAction` and `ActionError`. Expected failures are returned as data with a code (`unauthenticated`, `invalid`, `unavailable`). Other errors are logged on the server and returned with a safe message.
- Converted to return results: `createAirportPickupRequest`, `createWeddingEventRequest`, `createTourRequest`, `cancelBookingAction`, `restoreBookingAction`.
- `lib/actions/run-customer-action.ts`: `runCustomerAction` returns the data, or shows the failure as a toast and returns `null`. A signed-out customer gets a "Sign in" button that returns them to the page they were on. A request that never reaches the server is reported as a connection failure.
- Airport, wedding, tour and manage-booking flows show the real message. The airport page's sign-in link keeps the return URL.
- Not yet converted: admin, facilitator and gallery actions still throw. They have the same problem and should move to the same pattern.

## Single payment engine; smaller car booking file
- The car hire booking (`components/cars/car-details-client.tsx`) now uses `useMpesaPayment`, like every other service. Its own realtime channel, polling, 90-second timer and checkout wiring are gone. The file is 885 lines (1,012 before this change).
- `bookingWatch(id)` in `hooks/use-mpesa-payment.ts` is the booking watch config. Other services still define their own copies; they should move to shared builders.
- Pay now and pay later share one booking insert.
- The popup wiring in the payment hook is a named `openCheckout` function.
- `assertCanChangeBooking` replaces two copies of the owner-or-staff check in `lib/actions/bookings.ts`.
- The reminder bar stores each reminder's icon and style, instead of mapping a tone.


## UI polish pass
- Decorative rings (`ring-*` used as an edge) now have a `border border-transparent` beneath them, so forced-colors mode still draws an edge. Eight elements: auth shell, navbar logo, help button, testimonial frame, why-card icon, dashboard avatar, and the three auth status icons. The booking stepper already had a border.
- Scrollable dialogs, menus and selects use `overscroll-contain`, so scrolling past their end does not scroll the page behind. Eighteen containers.
- Edit profile, manage booking, booking summary and deposit dialogs use `rounded-2xl`, like the other dialogs. The payment dialog uses `rounded-2xl` too.
- Not done: `hover:` styling is not gated behind `@media (hover: hover)`. Tailwind 3 does not gate it, and 315 uses across 55 files need a build-config change.
