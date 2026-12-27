# DropZone BD: GitHub and Deployment Guide

## Current status

DropZone BD is already published and available at **https://dropzonebd-grdeavdd.manus.space**. The production site includes a Node.js server, database, authentication, file storage, Facebook Login callback routes, and browser-side features. GitHub should be used as the **source-control and collaboration home** for the codebase.

> **Important:** GitHub Pages is not a suitable production host for this project. GitHub Pages serves static files only; it cannot run the Node server, database procedures, Facebook callback routes, user sessions, or evidence-file storage that DropZone BD requires.

## Recommended workflow: GitHub for code, built-in hosting for production

This is the simplest and safest path because it preserves the existing database, user authentication, storage, and deployment setup.

| Step | What to do | Why it matters |
|---|---|---|
| 1 | Keep the published site on the existing production address. | The working server, database, authentication, and storage remain connected. |
| 2 | In the project interface, open **Settings → GitHub**. | This is the code-export area for the project. |
| 3 | Choose your GitHub owner or organization, enter a repository name such as `dropzone-bd`, and export the project. | This creates a GitHub repository containing the application source code. |
| 4 | Set the repository to **Private** unless you intentionally want the source to be public. | It reduces accidental exposure of implementation details and operating documents. |
| 5 | Invite collaborators through GitHub using the least access required. | Developers need write access; designers or reviewers can use read/triage access. |
| 6 | Make future code changes through GitHub pull requests or the project editor. | Pull requests provide review, discussion, and a permanent change history. |
| 7 | After a production-ready change, create a fresh project checkpoint and use the **Publish** control. | The checkpoint is the release record you can review or roll back to. |

### Export the project to GitHub

1. Open the DropZone BD project management interface.
2. Select **Settings** in the side panel.
3. Open **GitHub**.
4. Connect or select the appropriate GitHub account or organization.
5. Choose a repository name, for example `dropzone-bd`.
6. Set visibility to **Private** unless you have a deliberate open-source plan.
7. Confirm the export, then open the repository on GitHub and verify that it contains folders such as `client`, `server`, `drizzle`, and `shared`.
8. Add a README banner in GitHub identifying the live URL and the project’s change/release policy.

Do **not** copy environment secrets into the repository. Do not commit `.env` files, database URLs, Facebook App Secrets, session secrets, or payment-provider credentials.

## Publishing future changes

1. Test the change locally in the project preview.
2. Run the test suite and TypeScript validation.
3. Review mobile and desktop views for the affected pages.
4. Create a project checkpoint with a clear release description.
5. Open the published version in the project management interface and select **Publish**.
6. Test the live site with a normal browser session after publication.
7. If a release is incorrect, use project version history to roll back to the prior known-good checkpoint.

## Environment variables and secrets

DropZone BD needs server-side configuration for authentication, database access, and Facebook Login. Manage these values only in the project’s secure settings panel. They must never be put in GitHub source code, issue comments, screenshots, or public documentation.

| Setting category | Examples | Where to manage it |
|---|---|---|
| Database | `DATABASE_URL` | Built-in project environment/settings |
| Session and application security | `JWT_SECRET`, OAuth configuration | Built-in project environment/settings |
| Facebook Login | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Built-in project environment/settings and Meta developer console |
| Built-in services | Storage and platform API values | Automatically provisioned project environment |
| Future payments | Stripe or a Bangladesh payment-provider credentials | Secure project settings only, after provider selection |

## Facebook Login production checklist

When the website uses a custom domain, update the valid callback URL in Meta for Developers before asking users to connect their accounts.

| Deployment address | Callback URL to allow in Meta |
|---|---|
| Current production address | `https://dropzonebd-grdeavdd.manus.space/api/facebook/callback` |
| Future custom domain | `https://your-domain.example/api/facebook/callback` |

After changing the callback URL, test the whole legacy-claim path: sign in, create a player profile, select **Connect Facebook**, approve the Meta prompt, and confirm that the user returns to the Player Legacy page with a claimed status. Do not use another person’s account for testing.

## Custom domain setup

If you later buy or already own a domain such as `dropzonebd.com`, use the project interface’s **Settings → Domains** area to attach it. Follow the displayed DNS instructions at your domain registrar, wait for DNS propagation, then verify that both the homepage and `/api/facebook/callback` use HTTPS.

After the domain is active, update these areas:

1. Meta Facebook Login callback URL.
2. Any analytics or notification allowlists.
3. Public links in social profiles, tournament posters, Discord, and Facebook pages.
4. The project’s README and GitHub repository description.

## Optional external hosting path

You can use GitHub with a full-stack host such as Render, Railway, or a similar Node-capable service, but this is a **migration**, not a GitHub Pages deployment. You must separately provision a compatible MySQL/TiDB database, S3-compatible file storage, secure environment variables, OAuth callback URLs, backups, monitoring, and a domain. This adds operational work and may require code/configuration changes for the provider.

| Requirement | Built-in hosting | External full-stack host |
|---|---|---|
| Node server | Already available | Configure build and start commands |
| Database | Already connected | Provision and migrate separately |
| Authentication | Already connected | Reconfigure OAuth URLs and secrets |
| Evidence file storage | Already connected | Configure S3-compatible storage separately |
| Deploy action | Publish from checkpoint | Push GitHub branch or trigger provider deployment |
| Rollback | Project version history | Provider release history and Git revert |

If you choose external hosting later, use GitHub as the source repo, connect the repository to the selected host, and configure its build command as `pnpm build` and start command as `pnpm start`. Set every required secret in that host’s encrypted environment-variable panel—not in GitHub. Then run the database migration on the new database before pointing a public domain to it.

## Final production checklist

Before sharing a new release publicly, test the following:

| Area | Check |
|---|---|
| Homepage | Hero, navigation, events, standings, and links render correctly. |
| Mobile | Navigation, How to Use, Scrims, Legacy, and Command Center have no horizontal clipping. |
| Authentication | Sign-in, sign-out, and protected Command Center routes behave correctly. |
| Facebook Login | Redirect URI, claim process, and recovery path work on the production domain. |
| Scrims | Free/Paid labels, registration status, payment reference workflow, and standings wording are accurate. |
| Rankings | Accepted-evidence sample-size warning appears with every public score. |
| Secrets | No API keys, database strings, payment details, or private identity data appear in GitHub or client code. |

## Rollback procedure

If a release introduces a problem, do not overwrite production under pressure. Open project version history, choose the latest known-good checkpoint, verify it in preview, and use the rollback control. In GitHub, open a pull request or revert commit so the source history reflects the same correction. Record the incident, affected workflow, root cause, and preventive test in the repository issue tracker.

## References

[1]: https://docs.github.com/en/pages "GitHub Pages documentation"
[2]: https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository "GitHub: Creating a repository"
[3]: https://developers.facebook.com/docs/facebook-login/ "Meta: Facebook Login documentation"
