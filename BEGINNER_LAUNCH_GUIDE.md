# DropZone BD: Beginner Launch Guide

**If you have zero coding experience, read this page first.**

This guide explains the safest way to launch DropZone BD. Path A is for beginners (using the current system). Path B is for when you want to move the site to your own server later. The first path keeps the current managed application running and attaches your own domain. The second path is for later, when you have a developer and want to operate the full Node.js application outside the current platform.

> **Recommendation:** Start with the managed launch path. It keeps the running database, login system, file storage, and server configuration together. Use GitHub as your backup and source-code home, not as the production host.

## What you need before starting

| Item | Why it is needed | Where to get it |
|---|---|---|
| A domain name | Your public web address, such as `dropzonebd.com`. | A domain registrar you trust, such as Namecheap, Porkbun, Cloudflare Registrar, or GoDaddy. |
| A project owner account | Lets you change domains, release versions, manage database records, and invite project collaborators. | Your existing project account. |
| A private GitHub account | Keeps a backup of the source code and gives developers a safe collaboration workflow. | [GitHub](https://github.com). |
| A Meta developer account | Required only if you enable Facebook Login / player-legacy verification. | [Meta for Developers](https://developers.facebook.com). |

## Path A — Recommended: keep managed hosting and use your own domain

### Step 1: Buy the domain

Choose a short, easy-to-spell name. For a Bangladeshi PUBG Mobile community, a `.com` is easiest for most audiences, while `.gg` or `.bd` may fit if they are available and within your budget. Purchase the domain from a reputable registrar and turn on two-factor authentication on that registrar account immediately. Do **not** buy unrelated “SEO packages,” website builders, or email services until you know you need them.

Record your registrar login safely. Whoever controls the registrar controls your web address and email routing.

### Step 2: Export source code to GitHub

Open the DropZone BD project management area, then use **Settings → GitHub** to export the code to a new **private** repository. Confirm that it contains the `client`, `server`, `drizzle`, and `shared` folders.

Never upload `.env` files, database passwords, session secrets, Facebook App Secrets, storage keys, or screenshots of the project’s secret settings to GitHub.

### Step 3: Attach your domain

In the project management area, open **Settings → Domains** and choose **Add domain**. Enter your root domain, for example `dropzonebd.com`, and also add `www.dropzonebd.com` if you want both addresses to work.

The domain page will show the exact DNS record values needed. Copy those values exactly. Do not guess an IP address or reuse values from another website.

### Step 4: Add DNS records at your registrar

Open your domain registrar’s **DNS** page. Create the exact `A`, `CNAME`, or verification records shown by the project’s Domains page. DNS record forms normally ask for a record type, a host/name, a value/target, and a TTL. Cloudflare’s DNS guide describes this standard record-creation flow and notes that TTL controls how long record changes can take to reach visitors. [4]

Do not delete MX records if you already use email on the domain. Do not create duplicate records with conflicting values. DNS changes may appear quickly, but allow up to 24 hours before treating a verification delay as a fault.

### Step 5: Verify HTTPS and redirects

Return to the Domains page and select **Verify** after DNS is set. Once verified, test:

1. `https://your-domain.example`
2. `https://www.your-domain.example`
3. `https://your-domain.example/account`
4. `https://your-domain.example/api/facebook/callback` if Facebook Login is enabled

Choose one primary address—normally the root domain—and redirect the other address to it. Your host will provide the exact redirect option.

### Step 6: Update Facebook Login, if enabled

In Meta for Developers, add the precise production redirect URI:

```text
https://your-domain.example/api/facebook/callback
```

Keep the existing working address during the transition until you have tested the new callback. Then perform one safe test using an account you control: sign in, open the Player Legacy area, start the Facebook connection, authorize it, and verify the browser returns to the correct DropZone BD page.

### Step 7: Launch checklist

Before you share the new domain publicly, complete these checks.

| Check | What “good” looks like |
|---|---|
| Public pages | Homepage, Players, Teams, Tournaments, Scrims, Recruitment, Seasons, and Rules load over HTTPS. |
| Account flow | A normal user can sign in, open My Account, and sign out. |
| Organizer flow | A permitted organizer can create a Draft event without exposing it publicly. |
| Captain flow | A captain can see only their own squad and approved room access. |
| Phone test | Navigation, forms, buttons, and tables work at a narrow phone width. |
| Privacy | Anonymous visitors cannot access `/account`, operational records, room credentials, or moderation queues. |

### Step 8: Run it safely after launch

Make a checkpoint before a meaningful release. Test in preview first, then publish. Keep a short release note with the date, what changed, and who approved it. If something goes wrong, use project version history to return to a known-good release rather than making rushed live edits.

Create at least two owner-level contacts for the domain registrar and GitHub organization, but do not share one password. Invite each person through their own account and enable two-factor authentication for all owner accounts.

## Path B — Advanced: host the full application outside the managed platform

This is a **migration**, not a “GitHub Pages” launch. GitHub Pages only hosts static files; DropZone BD needs a Node server, database, tRPC API, login flow, session cookies, file storage, and scheduled integrity route.

Choose a Node-capable host such as Render or Railway. Both support GitHub-connected application deployment. Render documents automatic deploys from a linked source branch, while Railway’s quick start shows selecting a GitHub repository from a newly created project. [1] [2]

### External deployment sequence

1. Create a private GitHub repository and push the downloadable source package.
2. Ask a developer to replace the platform-specific authentication adapter described in `EXTERNAL_HANDOFF.md`, then configure the included S3-compatible storage adapter. Do **not** treat external login as ready until this is complete.
3. Provision a managed MySQL/TiDB-compatible database and an S3-compatible storage bucket. Configure automated backups before importing any real records.
4. Create encrypted environment variables on the host. Never store secrets in source files or GitHub Actions logs.
5. Set the host’s build command to `pnpm build` and start command to `pnpm start`.
6. Review and apply Drizzle migrations to the **new** database in order. Take a database snapshot first.
7. Deploy to the host-provided temporary URL. Test sign-in, private routes, uploads, and database writes before adding your custom domain.
8. Add the domain in the host dashboard. For example, Render’s documented sequence is add the domain in the service settings, set the required DNS values at the domain provider, then verify the domain; it also provisions and renews TLS certificates. [3]
9. Update Meta callback URLs, storage CORS settings, and any allowed-origin settings to use your production domain.
10. Run the launch checklist above, create a release tag in GitHub, and only then announce the new address.

> A full external move requires a developer because the current project uses managed authentication, storage, and scheduled-route services. Do not point your production domain to an incomplete migration.

## Recommended release habit

Use a simple three-environment habit as the platform grows:

| Environment | Purpose | Who uses it |
|---|---|---|
| Local development | Code experiments and automated tests. | Developer. |
| Staging / preview | Real browser testing with non-public test records. | Owner, organizer, and selected testers. |
| Production | Public competition records only. | Real users. |

For each change: make a branch, test it, ask one person to review it, publish it, then test the public address on a phone. Render can be configured to deploy after connected GitHub checks pass, which is useful after you establish a repeatable test workflow. [1]

## If something breaks

Do not delete data or repeatedly redeploy at random. First capture the exact page, error message, and approximate time. Roll back to the last working release. Then reproduce the issue in a preview or staging environment, fix it, add a regression test, and publish the corrected release.

## References

[1]: https://render.com/docs/deploys "Render deployment documentation"

[2]: https://docs.railway.com/quick-start "Railway Quick Start"

[3]: https://render.com/docs/custom-domains "Render custom domains"

[4]: https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/ "Cloudflare DNS record management"
