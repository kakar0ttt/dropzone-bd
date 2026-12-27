# DropZone BD — Netlify Drop Guide for Beginners

## The important answer first

> **Do not use Netlify Drop to launch the full current DropZone BD platform.**

DropZone BD is a **full-stack** application. It contains a React website, but it also depends on an Express/tRPC server, a database, sign-in sessions, encrypted room-access rules, managed storage, and role checks. Netlify Drop can publish a built website folder, but it does not move this existing server, database, login system, or storage configuration with the folder. [1] [2]

If you drag the current project or its static build to Netlify Drop, visitors may see a visual version of the homepage, but signing in, profile creation, squad registration, event management, private rooms, data updates, and all other API-powered features will fail. That is not a safe public launch.

| Your goal | Correct option | Why |
|---|---|---|
| Make the full live platform public now | Keep the current managed full-stack hosting and attach your domain. | The working database, server, authentication, storage, and role safeguards stay connected. |
| Give someone a design-only preview link | Use Netlify Drop with the built `dist/public` folder. | It can show static visuals but cannot run the current backend. |
| Move the complete app to Netlify later | Use a Git-connected Netlify project after a developer performs a serverless migration. | Express must be adapted to Netlify Functions, and managed auth/storage must be replaced or reconfigured. [2] |

## Option A — Recommended: publish the real full website

This is the safe option for a beginner. The platform is already hosted with its backend connected. You only need to point your own domain to it.

1. Open the project’s **Management UI**.
2. Choose **Settings** in the side panel.
3. Choose **Domains**.
4. Select **Add domain** and enter the domain you bought, for example `dropzonebd.com`.
5. The screen will show DNS records. Copy them exactly.
6. Log in to the company where you bought your domain. Open **Domain List**, select your domain, then choose **DNS** or **Manage DNS**.
7. Create the exact DNS records shown in the Management UI. Do not delete email-related MX records.
8. Return to **Settings → Domains** and select **Verify**.
9. When verification is complete, open your domain in Chrome. Check the homepage, **My Account**, and a public route such as `/tournaments`.

For this option, follow `BEGINNER_LAUNCH_GUIDE.md`, **Path A**, and complete `PRE_FLIGHT_CHECKLIST.md` before sharing the domain publicly.

## Option B — Netlify Drop design preview only

Use this option only when you understand that it is **not** a working competition platform. Do not advertise it as the live DropZone BD service and do not attach your public production domain to it.

### What you need

| Item | What to do |
|---|---|
| DropZone BD ZIP file | Download and extract `DropZone-BD-final-handoff.zip`. |
| Computer | Use Windows, macOS, or Linux. A phone is not suitable for building the project. |
| Node.js | Install the current LTS version from [nodejs.org](https://nodejs.org/). |
| Free Netlify account | Create one at [Netlify](https://www.netlify.com/) so you can claim and manage the preview. |

### Exact steps

1. Extract the DropZone BD ZIP file to an easy-to-find folder, such as **Documents/DropZone-BD**.
2. Open a terminal in that folder. On Windows, open the folder in File Explorer, click the address bar, type `cmd`, and press **Enter**. On macOS, open **Terminal**, type `cd `, drag the folder into Terminal, then press **Enter**.
3. Copy and run these commands one at a time:

   ```bash
   corepack enable
   pnpm install
   pnpm build
   ```

4. Wait until the last command finishes successfully. It creates a folder named `dist/public` inside the project folder.
5. Open [Netlify Drop](https://app.netlify.com/drop) and sign in.
6. Drag the **`dist/public` folder** onto the Netlify Drop area. Do not drag the whole source folder and do not drag the ZIP file.
7. Wait for Netlify to show a preview URL, usually ending in `netlify.app`.
8. Open that URL and use it only to inspect the visual design. The homepage may display, but data-backed actions are expected not to work because the backend was not deployed.

Netlify documents that Netlify Drop can publish a folder of web files and that signed-in users can drop projects that require a build. It also allows a pre-built output folder to be dropped. [1]

## Option C — Full Netlify migration (developer-required)

A full Netlify launch is possible only after a deliberate migration. It is not a button-click conversion. A developer must replace the existing managed authentication and storage adapters, provision a separate compatible database and object storage, move environment secrets to Netlify, convert the Express/tRPC application to Netlify Functions, configure SPA redirects, run migrations on the new database, and test every protected route before any real user data is imported. Netlify’s Express guide specifically uses Netlify Functions to deploy Express applications. [2]

Do not give database passwords, OAuth secrets, or the current source package’s environment settings to anyone through chat or public GitHub repositories. Use the host’s encrypted environment-variable settings and a private repository.

## What to do now

For the actual public launch, use **Option A**. It gives you a working site immediately and keeps the backend connected. Use **Option B** only if you want a temporary visual demo. If you later choose a Netlify migration, give a developer `EXTERNAL_HANDOFF.md` and this guide before asking them to move the site.

## References

[1]: https://docs.netlify.com/deploy/create-deploys/ "Netlify — Create deploys"

[2]: https://docs.netlify.com/build/frameworks/framework-setup-guides/express/ "Netlify — Express on Netlify"
