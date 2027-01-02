# Known issues

Run `scripts/audit.sh` to re-check. Items marked **fixed** stay here until the audit stops reporting them.

## Fixed

- Admin pages failed with "couldn't load": list endpoints returned paginated objects. Backend now returns bare arrays (`cosmara-backend` 33612cf).
- Django warning W001 about `PAGE_SIZE` without a pagination class (`cosmara-backend` 8b66c52).

## Open

- **eslint baseline (28 errors):** `react-hooks` rules flag `setState` inside effects (login, verify, admin dashboard, airport pickups, wedding events, booking form, related cars, dashboard client, pay-confirm modal), `any` types (badge-status and others), unescaped apostrophes in `app/not-found.tsx`, and a ref read during render. Not crashes, but fix before the next release.
- **Supabase references left:** `next.config.ts` still allows the Supabase image host; `app/privacy/page.tsx` names Supabase as a processor; `docs/ADDING-A-SERVICE.md` describes `lib/supabase/proxy.ts` and `supabase/migrations/`, which no longer exist; `types/index.ts` comments on Supabase joins. Clear these after the database and images move.
- **Not verified:** `next build` (blocked here by Google Fonts), a browser pass over pages, Paystack dashboard callback and webhook URLs, R2 CORS for partner photo uploads, Swagger UI in a browser.
- **Admin booking edit:** editing an existing pending booking pays as-is; there is no backend edit endpoint.
- **Password reset:** per-email rate limit not added; current limits are per IP (10/min) and a 60 s per-account cooldown.
- **Sandbox-only:** Postgres stops between sessions here, which makes backend tests error with connection refused. Restart with `service postgresql start` before running the audit.
