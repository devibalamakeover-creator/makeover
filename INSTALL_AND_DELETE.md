# Devibala Makeover – Installable app and deletion update

## Existing deployment
1. Back up your Supabase database and existing project. Extract this ZIP and copy your existing `.env` into the project root (never commit it). Existing Vercel environment variables must remain configured.
2. In Supabase SQL Editor, run `delete_migration.sql` in full. It requires the previous business and edit migrations. For missing product permissions, run `products_migration.sql` in full; this retains owner-only access. Do not rerun the base schema for an existing database.
3. Run `npm ci` and `npm run build`. Deploy the project to Vercel with the included configuration (output `dist`). Use HTTPS.
4. Desktop Chrome/Edge: open deployed website, click Install app or browser install option. Android Chrome: Install app / Add to Home screen. iPhone/iPad Safari: Share > Add to Home Screen (Open as Web App if offered). No APK or app store submission is included. Internet is required for all records.

## Deletion
Products: individual Delete, Delete selected, Delete all products (all currently loaded products belonging to signed-in user). Each operation confirms, removes database row first, then attempts image cleanup; partial failures are reported. Customers and services: Delete is blocked if linked to any booking. Bookings: Delete is blocked if payments exist. Payments: Delete incorrect payment is for erroneous entries only, not refunds; it adjusts totals and saves original payment/correction data in the restricted audit table. Reports are derived from source records and are not separately deletable. Existing single-parlour trusted staff access model is retained; do not invite untrusted users. Audit contains personal/financial data; restrict access and apply an appropriate retention policy.

## Verification
JSX parser and JS syntax checks passed. Test the deployed install flow, database RPC, image deletion and payment totals on a test database before production use. Full Expo build, live Supabase and physical device installation have not been verified here. No credentials, node_modules or Git history included.

## Branding update
The login form and Home welcome card contain the themed Install App button. The top navigation includes the supplied monogram; the web favicon, PWA icons and Expo icon use the same artwork. Already installed apps may need to be removed and reinstalled to refresh their icon. No database migration is needed for this branding update itself.
