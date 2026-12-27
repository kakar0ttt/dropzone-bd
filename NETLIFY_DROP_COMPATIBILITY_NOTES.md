# Netlify Drop Compatibility Notes

**Checked:** 27 August 2026

Netlify’s deployment documentation states that Netlify Drop accepts a folder containing site files, including `.html` files, and can publish a pre-built output folder. When an authenticated user drops a project that requires a build, Netlify can detect the framework and run a build; dropping an already built output also works.

This DropZone BD project is not a static website. It requires an Express/tRPC backend, a database, session/OAuth handling, protected room credential delivery, and managed storage. Netlify’s Express documentation describes Express deployment through Netlify Functions, which requires a source-controlled build/deployment configuration and an Express-to-function compatibility migration. A drag-and-drop static output does not transplant the existing backend, database, OAuth, or storage services.

**Safe guidance:** Netlify Drop can be used only to publish a non-functional static preview of the compiled client. It is not a safe production host for the current application. The recommended production path remains the existing managed full-stack hosting with custom-domain support. A full Netlify migration requires a developer to replace managed authentication/storage and adapt the server to Netlify Functions before a Git-connected deployment.

## Sources

- https://docs.netlify.com/deploy/create-deploys/
- https://docs.netlify.com/build/frameworks/framework-setup-guides/express/

## Render free-tier finding

Render documents that free web services, Render Postgres databases, and key-value instances are available. Its own free-tier documentation also explicitly states that free instances have important limitations and should not be used for production applications. Render's free database offering is Postgres, while the current DropZone BD project uses a MySQL/TiDB-compatible database and managed authentication/storage adapters. A direct Render launch would therefore be a migration, not a beginner-safe drop-in deployment.

- https://render.com/docs/free

## Supabase and Railway free-tier findings

Supabase's current free plan includes a PostgreSQL database, authentication, API access, and file storage, but free projects pause after one week of inactivity and it is not a direct host for this existing Express/tRPC server. Moving DropZone BD to Supabase would require a database migration from MySQL/TiDB, a rewrite of the managed OAuth/storage adapters, and likely a separate frontend/server deployment.

Railway's current free plan starts with a 30-day $5-credit trial and then provides $1 per month. It can run a Node application, but this is a usage-credit offer rather than an unlimited, permanently free production service. It is a better technical fit than static hosting but not the best zero-experience, zero-cost launch path.

- https://supabase.com/pricing
- https://railway.com/pricing
