# Deploy Makeover to Vercel

This package preserves the uploaded application source and database migrations. It sets Expo Metro single-page web export and Vercel publishing of `dist`.

1. Copy the contents of this folder into the existing Git repository root (the folder containing package.json). Keep your existing local .env and .git. Do not copy node_modules or dist into Git.
2. In Vercel Project Settings choose Framework Preset Other, Root Directory `.` (or the actual folder containing package.json), Install Command `npm ci`, Build Command `npm run build`, Output Directory `dist`, Node.js 22.x.
3. Add EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY and EXPO_PUBLIC_PARLOUR_ADDRESS in Vercel Environment Variables for Production and Preview as needed. Use existing project values. Only a publishable/anon key is appropriate, never service role. Rebuild after changes.
4. Locally run `npm ci` and `npm run build`; confirm dist/index.html exists. Commit source and vercel.json, push, then redeploy in Vercel. Open the latest successful production deployment URL.
5. If 404 persists, check the deployment build logs, root directory, output directory and assigned domain; a missing deployment/domain is a different issue.

No SQL change is required solely for hosting. Existing application and SDK dependencies are preserved. The original archive included local .env.local with a Vercel token; do not publish it. If any credentials were committed previously, inspect Git history and rotate exposed private credentials.
