# Independent Deployment Guide — DropZone BD

DropZone BD runs as a standard Node.js 22 full-stack application (Express 5 + tRPC v11 + React 19 + Vite 7 + Drizzle ORM) with zero platform lock-in. This guide walks through deploying independently on **Railway** or **Render** using **TiDB Cloud / MySQL** and **Cloudflare R2**.

---

## 1. Prerequisites & Secrets Generation

Generate two strong random secrets locally (never commit them to Git):

```bash
# JWT_SECRET (signs HTTP-only session cookies & encrypts room credentials)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# CRON_SECRET (authenticates scheduled integrity checks)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 2. Provision MySQL / TiDB Cloud & Run Migrations

1. Create a MySQL 8+ or **TiDB Cloud Serverless** cluster and database (e.g., `dropzone_bd`).
2. Copy the MySQL connection string into `DATABASE_URL`:
   - TiDB Cloud example:
     `mysql://<user>:<password>@<host>:4000/dropzone_bd?ssl={"rejectUnauthorized":true}`
3. Apply the Drizzle SQL migrations in order (`drizzle/0000_*.sql` through `drizzle/0009_independent_auth_password_hash.sql`):
   ```bash
   export DATABASE_URL="mysql://..."
   pnpm exec drizzle-kit migrate
   ```
   *(Review `drizzle/0009_independent_auth_password_hash.sql` before applying to an existing database that already contains `users` rows; ensure existing `email` values are unique or `NULL`.)*

---

## 3. Provision Cloudflare R2 (Private Evidence Bucket)

1. In Cloudflare Dashboard -> **R2 Object Storage**, create a **private** bucket (e.g., `dropzone-bd-evidence`). Do **not** enable public bucket access — screenshot evidence is served exclusively through `/storage/*` with owner/admin authorization.
2. Create an R2 API Token with **Object Read & Write** permissions scoped to that bucket.
3. Record these five environment variables:
   - `S3_ENDPOINT=https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com`
   - `S3_REGION=auto`
   - `S3_BUCKET=dropzone-bd-evidence`
   - `S3_ACCESS_KEY_ID=<token access key id>`
   - `S3_SECRET_ACCESS_KEY=<token secret access key>`

*(Backblaze B2 and AWS S3 work identically with their respective endpoint and region values.)*

---

## 4. Configure OAuth Callbacks

### Facebook Legacy Player Verification (Meta)
1. In [Meta for Developers](https://developers.facebook.com/), open your app -> **Facebook Login -> Settings**.
2. Add your production callback under **Valid OAuth Redirect URIs**:
   ```
   https://<your-domain>/api/facebook/callback
   ```
3. Set `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET` in your host's encrypted environment variables.

### Optional: Google Sign-In
1. Leave `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` blank if you only want Email + Password authentication.
2. To enable Google Sign-In, create an OAuth 2.0 Web Client in Google Cloud Console and add the authorized redirect URI:
   ```
   https://<your-domain>/api/auth/google/callback
   ```
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. The "Continue with Google" button will appear automatically on `/login` and the sign-in modal.

---

## 5. Deploy to Railway or Render

### Option A: Railway
1. Push your repository to a private GitHub repo (confirm `.env` is **not** committed).
2. Create a new Railway project -> **Deploy from GitHub repo**.
3. Railway will automatically detect `Dockerfile` (or you can use Nixpacks with build command `pnpm install --frozen-lockfile && pnpm build` and start command `pnpm start`).
4. Add all required variables from `.env.example` in **Variables**:
   - `NODE_ENV=production`
   - `APP_BASE_URL=https://<your-domain>`
   - `DATABASE_URL`
   - `JWT_SECRET`
   - `OWNER_EMAIL` (your email address — auto-promoted to `admin` on sign-up/sign-in)
   - `CRON_SECRET`
   - `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
   - `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`
   - Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DISCORD_WEBHOOK_URL`
5. Under **Settings -> Healthcheck Path**, set `/healthz`.
6. Attach your custom domain and update `APP_BASE_URL` + Meta/Google redirect URIs to match.

### Option B: Render
1. Push your repository to GitHub.
2. Create a new **Web Service** on Render connected to the repo.
3. Choose **Docker** runtime (uses `Dockerfile`) or **Node** runtime:
   - Build Command: `corepack enable && pnpm install --frozen-lockfile && pnpm build`
   - Start Command: `pnpm start`
4. Set **Health Check Path** to `/healthz`.
5. Add the same encrypted environment variables listed above (Render automatically injects `PORT`).

---

## 6. Schedule Daily Integrity Checks

The integrity endpoint (`POST /api/scheduled/platform-integrity`) accepts standard Bearer token authentication using `CRON_SECRET`:

```bash
curl -fsS -X POST "https://<your-domain>/api/scheduled/platform-integrity" \
  -H "Authorization: Bearer $CRON_SECRET" \
  -H "X-Cron-Source: github-actions"
```

- Returns `503` if `CRON_SECRET` is unset.
- Returns `403` if the token is missing or invalid.
- Returns `200` with `{ ok: true, status: "Healthy" | "Attention", summary: ... }` when authorized.

Schedule this daily via **Railway Cron**, **Render Cron Jobs**, **cron-job.org**, or a GitHub Actions `schedule` workflow.

---

## 7. Post-Deploy Smoke Checklist

1. Visit `https://<your-domain>/healthz` -> confirms `{"ok":true}`.
2. Sign up with your `OWNER_EMAIL` on `/login` -> confirm `/owner` and `/readiness` unlock.
3. Verify public routes (`/`, `/tournaments`, `/scrims`, `/rankings`, `/players`, `/teams`).
4. Create a player profile and upload a screenshot in `/legacy` -> confirm it uploads to R2, runs OCR, and `/storage/evidence/...` is accessible to the owner/admin and returns `403` when logged out.
5. Test `/api/facebook/login` -> confirm Meta redirects back to `/api/facebook/callback` cleanly.
6. Trigger `POST /api/scheduled/platform-integrity` with `CRON_SECRET` -> confirm `/readiness` records the latest run.
