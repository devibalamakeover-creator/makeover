# Latest update: See INSTALL_AND_DELETE.md for PWA deployment and deletion migration.

# WhatsApp Mobile V4 — read first

Existing V3 installation: stop Expo and replace ONLY App.js in D:\kalai\makeover. Keep .env, package files, database and ProductCatalogue.js. No new SQL needed for this WhatsApp change. Previously missing RPCs must already be installed. Restart with npx expo start --tunnel --clear. On Android/iOS, booking confirmation and payment reminders try the installed WhatsApp app first, then the HTTPS link if unavailable. On desktop browser, WhatsApp Web may require login. Staff must press Send in WhatsApp; no automated delivery or delivery tracking. Customer consent, valid number, verified booking price and configured parlour address are still required. Device and live database tests not performed. Full source and earlier migrations included for reference.

# Makeover – WhatsApp Update

Upgrade from Makeover Business Update. No Twilio or paid messaging API required. WhatsApp opens with prefilled text; staff must press Send. No automatic sending or delivery tracking.

1. Back up your database and existing project. Extract this ZIP. Copy your existing `.env` into this folder; append `EXPO_PUBLIC_PARLOUR_ADDRESS="Your actual parlour address"`. This business address is public frontend configuration; never add private secrets here.
2. In Supabase SQL Editor run `business_migration.sql` completely if your financial database migration is incomplete; otherwise run `whatsapp_migration.sql`. These retain existing data and create a separate WhatsApp consent flag (default false). Existing SMS consent is not reused. Base schema and products migration are included for new installs only; do not reset existing database.
3. Run `npm ci`, then `npx expo start --clear`.
4. Customers: obtain customer permission, then enable WhatsApp consent. Use a valid Indian mobile number.
5. Bookings: save appointment, then tap WhatsApp confirmation on its card. WhatsApp opens with service, original price, date, time and address. Press Send. On desktop, sign in to WhatsApp Web or use the desktop app.
6. Payments: customer card has WhatsApp payment reminder if balance is outstanding. It includes total, paid and pending. Tap and press Send. Missing historical prices must be reconciled before sharing affected balances.
7. Existing dashboard, reports, payment recording, product catalogue, login and layout are retained. No SMS function is invoked by the new frontend. Old SMS columns remain for historical records; old deployed Edge Function can be removed in Supabase if no other clients use it. Removing it is optional; do not delete financial records.

Testing: source syntax and archive integrity checked; live Expo, WhatsApp and database execution require your environment. No credentials included. Existing single-parlour trusted authenticated staff model retained.

## Edit options update
For an existing working WhatsApp project, back up first, then run `edit_migration.sql` in Supabase SQL Editor. Do not rerun the base schema. Copy App.js and ProductCatalogue.js into your existing project to retain your already-fixed React Native dependencies and `.env`. Alternatively extract the full ZIP, copy your `.env`, run `npm ci`, then `npx expo install --fix` (SDK 52 expects React Native 0.76.9), `npx expo-doctor`, and `npx expo start --tunnel --clear`. Use SDK 52 compatible Expo Go. The bundled package lock is the original SDK 52 lock, not a regenerated lock.

Customers and services: Edit opens a modal; save or cancel. Changing phone clears consent. Existing booked prices do not change when service price is edited. Bookings: edit active appointments, date/time/notes/status; customer/service may change only before payment. Completed/cancelled records are not rewritten. Paid bookings cannot be cancelled without a separate refund workflow. Home offers an edit shortcut. Products retain existing name/description/image editing. Payments: Correct payment requires a reason; old/new amount and actor are stored in payment_corrections; overpayments blocked; not a refund or delete. Reports: editable month filter for monthly rows, all-time totals remain all-time. Dashboard and reports calculate financial totals from records, not manual overrides. WhatsApp confirmation reflects current saved booking details; staff must press Send.

Verification: JSX syntax checked, ZIP integrity checked. SQL and mobile runtime not tested against live environment. Test customer/service edits, active booking reschedule, paid booking restrictions, payment correction and audit row, report filter, and WhatsApp after edit.

## Booking amount and popup fix (latest)
For existing databases, back up then run `existing_database_upgrade.sql` in Supabase SQL Editor (all statements, not just a selection). This includes previous business, WhatsApp and edit migrations followed by the new booking RPC and price reconciliation RPC. Do not rerun the base schema on an existing installation. For fresh databases run base and product schema first, then the combined upgrade.
Copy App.js and ProductCatalogue.js into your existing project; retain your .env and corrected Expo dependency files. Restart Expo. New bookings save the service price server-side and show a small confirmation modal with OK and Send WhatsApp confirmation. The WhatsApp action opens the prefilled chat; press Send manually. Web uses same-tab navigation to avoid popup blockers; return to the app via Back. Old NULL prices are intentionally not guessed: use Set verified booking amount on the booking card. Enter the original agreed amount. No automatic delivery or live database testing is claimed.

## Booking fix V3 (mandatory)
Stop Metro. Copy App.js and ProductCatalogue.js into D:\kalai\makeover (not a nested folder); retain existing .env and dependency files. Back up database; run existing_database_upgrade.sql then booking_v3_repair.sql in the same Supabase project as .env. Start `npx expo start --tunnel --clear`. Header must read BOOKING FIX V3. Book a new appointment: RPC must return persisted amount and the small modal appears before data refresh, with OK and WhatsApp buttons. Existing NULL amounts remain unchanged; use Set verified booking amount after confirming actual agreed price. WhatsApp requires manual Send. No live database or device test performed.
