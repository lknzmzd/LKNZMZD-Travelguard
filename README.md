# LKNZMZD Travelguard

A responsive, local-first travel planning dashboard. Intended domain: **travelguard.lknzmzd.com**.

## Included in v0.1.0
- Multiple trips with destination, dates, status, budget and currency
- Per-trip itinerary with dates, times and locations
- Booking reference organizer (not a booking engine)
- Packing checklist and completion progress
- Expense tracking with per-trip currency totals (no FX conversion)
- Travel-document readiness checklist (no document uploads)
- Browser localStorage persistence and JSON export/import
- Mobile-responsive, dependency-free single-page interface

## Deploy
Connect this GitHub repository to Cloudflare Pages. Use **no build command** and set the **output directory** to `/` (repository root). Set the custom domain to `travelguard.lknzmzd.com` in Cloudflare Pages after deployment. This repository does not configure Cloudflare DNS or deployment automatically.

## Data and privacy
All records are stored in the browser's localStorage, not in an account or cloud database. Data is not synchronized between devices. Clearing browser data or using private mode may lose records. Export backups regularly. JSON exports are **not encrypted**; store them securely. Do not enter passport numbers, payment card information, or other sensitive identifiers. Document tracking records are checklists, not actual uploaded files.

## Current limitations
No live flight/hotel bookings, maps, visa checks, exchange rates, reminders, file uploads, user accounts, collaboration, or encrypted storage. These must not be presented as available features.

## Next engineering milestones
1. Add automated browser tests and data schema validation/migrations.
2. Build accessible, more advanced itinerary timeline and booking states.
3. Add offline PWA support and CSV expense export.
4. Implement authenticated, encrypted sync with an explicit privacy/security review before enabling document uploads.
5. Connect to LKNZMZD ID, Planflow and Notify after stable APIs exist.
