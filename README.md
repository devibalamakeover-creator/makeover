# Beauty Parlour Mobile App

A React Native + Expo starter mobile app with Supabase integration.

## Included
- Dashboard with customer, service, appointment counts
- Customer create/list/delete
- Service create/list
- Appointment booking and list
- Supabase schema SQL
- Pink and white mobile-first interface

## Requirements
- Node.js LTS
- Expo Go app on your Android phone (for testing)
- A Supabase project

## Setup

1. Extract the ZIP and open this folder in VS Code.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the project root by copying `.env.example`.
4. Add your Supabase Project URL and anon/publishable key.
5. In Supabase Dashboard, open SQL Editor and run `supabase_schema.sql`.
6. Start the app:

   ```bash
   npx expo start
   ```

7. Scan the QR code using Expo Go.

## Important security note
This is a starter project, not a production-ready system. The SQL policies are a basic authenticated-user prototype and do not isolate records by parlour owner. Before storing real customer data, implement owner-specific `user_id` columns and row-level security policies, add authentication screens, and never put a Supabase service-role key in a mobile app.

## Next development steps
- Add login/sign-up and owner-specific data access
- Add edit forms and appointment status updates
- Add billing, payment history, expenses, staff, stock and PDF/Excel reports
- Add notifications and customer reminders
