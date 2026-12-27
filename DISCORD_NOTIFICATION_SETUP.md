# Discord Notification Setup

DropZone BD’s in-platform Notification Center is active without Discord. A Discord connection is **not configured** for this project, so no external messages are sent automatically yet.

## Required configuration

Create a dedicated Discord channel for public operational alerts, then create a channel webhook in Discord: **Server Settings → Integrations → Webhooks → New Webhook**. Provide its URL as the `DISCORD_WEBHOOK_URL` project secret when external delivery is ready to be enabled.

## Safe event scope

Discord should receive only non-sensitive notifications such as published tournament and scrim announcements, public schedule changes, and a reminder that captains should check the private Notification Center. The website must never place room IDs, room passwords, Facebook-related identity information, private applicant notes, personal email addresses, or dispute evidence in Discord.

## Recommended operating model

Keep registrations, check-ins, room release, score review, and dispute notifications inside DropZone BD. Post only a neutral Discord prompt such as: “A competition update is available. Authorized participants should review DropZone BD.” This preserves the platform’s captain, organizer, referee, and administrator boundaries.

## Activation checklist

1. Create a dedicated Discord channel and webhook with an organizer-controlled Discord account.
2. Provide the webhook URL through the secure project-secret interface; do not paste it into source code, screenshots, or a public chat.
3. Enable only the safe public reminder events above.
4. Send a single test notification, verify its destination, and confirm it contains no protected competition data.
