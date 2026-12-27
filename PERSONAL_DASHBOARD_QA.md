# Personal Dashboard QA Notes

## Visual verification — 27 August 2026

The private `/account` page rendered successfully for the signed-in platform-administrator account at desktop and 390 × 844 mobile sizes. The desktop layout presented the account identity, session-security card, readable sign-out control, four summary counters, player-identity action, roster and registration states, organization role, private activity, and evidence status in distinct panels.

The mobile layout condensed the same information into a single readable sequence without observed horizontal overflow. Primary actions remained visible, including **Create player profile**, **Find a squad**, **Open Captain space**, **Explore events**, **Operations**, and **Sign out**. The user’s organization entry remained correctly labelled **5 Warriors Fate** and **Owner**.

## Automated privacy and account checks

The router lifecycle regression now verifies that the account overview rejects anonymous callers, returns only the current user’s account and player record, excludes another user’s private notification, preserves recipient-only notification state, and presents the captain’s own squad and registration after successful registration. Full-count totals are calculated separately from the short recent-activity lists.
