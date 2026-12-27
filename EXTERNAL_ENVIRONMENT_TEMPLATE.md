# External Environment Configuration Reference

Use this document only as a **reference** when adding encrypted environment variables in your external host or creating a private local `.env` file. Do not commit populated secrets to GitHub.

| Variable | Required externally? | Purpose |
|---|---:|---|
| `NODE_ENV` | Yes | Set to `production` for the deployed service. |
| `DATABASE_URL` | Yes | MySQL/TiDB-compatible database connection string. |
| `JWT_SECRET` | Yes | Long, random server-side session/signing secret. |
| `FACEBOOK_APP_ID` | Yes, for Facebook legacy claims | Meta app identifier. |
| `FACEBOOK_APP_SECRET` | Yes, for Facebook legacy claims | Meta app secret. Keep server-side only. |
| `S3_ENDPOINT` | Yes, after replacing Manus storage | S3-compatible storage API endpoint. |
| `S3_REGION` | Yes, after replacing Manus storage | Storage provider region. |
| `S3_BUCKET` | Yes, after replacing Manus storage | Private bucket for screenshot evidence and uploads. |
| `S3_ACCESS_KEY_ID` | Yes, after replacing Manus storage | Storage access credential. |
| `S3_SECRET_ACCESS_KEY` | Yes, after replacing Manus storage | Storage secret credential. |
| `S3_PUBLIC_BASE_URL` | Usually | Public/proxied asset base URL, if your storage design needs one. |
| `VITE_APP_ID` | Depends on replacement auth | Client-side application identifier for your selected identity solution. |
| `OAUTH_SERVER_URL` | Depends on replacement auth | Auth provider server URL. |
| `VITE_OAUTH_PORTAL_URL` | Depends on replacement auth | Client-side login portal URL. |
| `VITE_ANALYTICS_ENDPOINT` | Optional | Analytics endpoint. |
| `VITE_ANALYTICS_WEBSITE_ID` | Optional | Analytics website identifier. |

> Authentication is still tied to the original managed OAuth provider and must be replaced before an independent launch. Storage is already S3-compatible: configure all five `S3_*` credential variables together. Screenshot evidence stays private through the application proxy.
