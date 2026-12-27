# DropZone BD: External Project Handoff

## What this package contains

The accompanying source archive contains the **DropZone BD** React, Node.js, tRPC, Drizzle, Tailwind, and Vitest project. It includes public competition pages, Scrims, organizer workflows, ranking and screenshot-evidence logic, Facebook legacy-link integration code, database migrations, user manuals, operations documentation, and the GitHub/deployment guide.

| Included | Purpose |
|---|---|
| `client/` | React user interface and responsive styling. |
| `server/` | Node.js server, tRPC procedures, authentication integration, and workflow logic. |
| `drizzle/` | Database schema and generated SQL migrations. |
| `shared/` | Shared labels, scoring, ranking, scrim, and evidence-policy utilities. |
| `OPERATIONS.md` | Competition, organizer, scrim, evidence, and administration operating guidance. |
| `USER_MANUAL.md` | Role-based instructions for players, captains, organizers, referees, and admins. |
| `GITHUB_AND_DEPLOYMENT_GUIDE.md` | GitHub source-control and deployment guidance. |
| `BEGINNER_LAUNCH_GUIDE.md` | Beginner-oriented domain, managed-launch, external-migration, backup, security, and rollback guide. |
| `EXPANSION_AND_HANDOFF_DESIGN.md` | Data-minimization and authority decisions for brackets, seasons, recruitment, role management, and announcements. |
| `EXTERNAL_ENVIRONMENT_TEMPLATE.md` | Non-secret configuration reference for an external deployment. |

The archive intentionally excludes `node_modules`, local development logs, build output, `.env` files, secrets, session data, exported credentials, and database records. Those items are machine- or environment-specific and must not be transferred as source code.

## Current feature snapshot

The handoff contains the current source for private account dashboards; role-safe organizer and owner controls; review and audit records; tournament check-ins; stage and pairing-aware progression; roster substitution requests; verified map analytics; seasonal standings; player availability; LFT/LFO recruitment; moderation reports; notification settings; and non-destructive integrity diagnostics. Public routes deliberately show only data that has passed their respective publication or verification boundary.

## What must change outside Manus

The project is currently designed to run inside an environment that provisions several services. Moving it to your own hosting provider means replacing or reconfiguring these services.

| Current capability | External replacement required |
|---|---|
| MySQL/TiDB database | Managed MySQL or TiDB-compatible database. |
| Manus OAuth template | A self-hosted session/authentication provider or a rewritten authentication layer. |
| Forge file storage | S3, Cloudflare R2, Backblaze B2, or another S3-compatible storage provider. |
| Built-in deployment | A Node-capable host such as Render, Railway, Fly.io, AWS, or a VPS. |
| Built-in secrets | Host-provided encrypted environment variables. |

> **Important:** A GitHub repository alone is not a production host. GitHub Pages cannot execute the Node server or tRPC API, run database migrations, process Facebook callbacks, maintain sessions, or serve secure evidence uploads. Use GitHub for version control, then deploy the repository to a Node-capable platform.

## Recommended external setup sequence

1. Extract the archive, install Node.js 22+ and pnpm, then run `pnpm install`.
2. Create a new private GitHub repository and push the project source. Do not add `.env` to Git.
3. Provision a MySQL database and set `DATABASE_URL` in your host’s encrypted environment settings.
4. Use `EXTERNAL_ENVIRONMENT_TEMPLATE.md` as a reference when creating encrypted environment variables in your external host. Fill only the values your external environment needs.
5. Replace the Manus-specific authentication wiring in `server/_core` with your selected auth provider before treating external login as production-ready.
6. Configure the included S3-compatible storage adapter in `server/storage.ts`. It supports AWS S3, Cloudflare R2, and compatible providers through the `S3_*` variables; screenshot evidence is served only to its owner or an administrator.
7. Run Drizzle migrations against the new database. Review every migration before running it in production.
8. Create a Meta app, enter `FACEBOOK_APP_ID` and `FACEBOOK_APP_SECRET`, and register `https://your-domain.example/api/facebook/callback` as the valid OAuth redirect URL.
9. Deploy to a Node-capable platform using `pnpm build` as the build command and `pnpm start` as the start command.
10. Attach a custom domain, enable HTTPS, update the Meta callback URL, then test the full player legacy, screenshot evidence, organizer, scrim, and ranking flows.

## Local development

```bash
pnpm install
# Create a private .env locally from the external configuration reference.
# Fill development-only values; never commit the resulting .env file.
pnpm test
pnpm check
pnpm dev
```

## Database migration process

The `drizzle/` directory includes migration files. In a new external database, apply them in order after reviewing them. Use a database backup before any production migration.

```bash
pnpm drizzle-kit generate
# Review the generated SQL before applying it through your migration process.
```

The exact command to apply a migration depends on the external database and deployment host you choose. Avoid using unreviewed automatic migrations against production.

## Hosting choice

For a first external launch, select one platform that supports a persistent Node web server, encrypted environment variables, custom domains, and managed MySQL. Connect the GitHub repository, configure the build and start commands, add all required secrets there, and deploy. The GitHub/deployment guide in this package contains a fuller pre-launch and rollback checklist.

## Security checklist

- Keep Facebook App Secret, database passwords, S3 credentials, JWT/session secrets, and payment-provider keys only in encrypted environment settings.
- Make the repository private until the security and deployment configuration are independently reviewed.
- Apply rate limits and file-size/type validation to evidence uploads.
- Keep screenshot evidence private unless an administrator intentionally publishes a derived result.
- Use HTTPS for the application, Facebook callback, and storage URLs.
- Rotate credentials immediately if they are committed or shared publicly.
