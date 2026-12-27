# DropZone BD Expansion and Handoff Design

## Product direction

This release adds operational depth without replacing PUBG Mobile’s leaderboard-oriented event model with a fictional single-elimination system. A tournament may contain real organizer-entered **stages** and **pairings**. Pairing cards remain explicitly unassigned until an authorized organizer records the participating squads and, when appropriate, the advancing squad. No client view infers a winner from standings alone.

## Additive models

| Model | Purpose | Access boundary |
|---|---|---|
| `tournamentStages` and `tournamentBracketEntries` | Organizer-entered stage progression and actual pairings/advancement. | Public only for non-Draft events; write access is organizer/admin. |
| `rosterSubstitutionRequests` | Captains request a specific roster change for an approved registration; organizer decides. | Captain/authorized squad actor creates; event staff decides; only involved parties can read. |
| `organizerVerificationRequests` | Organization owner asks for verification with private supporting context. | Owner creates; platform administrator reviews. |
| `competitionSeasons` and `seasonStandings` | Transparent, archived seasonal points based on verified, opted-in event results. | Admin defines/recomputes; public reads current/archived published data only. |
| `availabilityWindows` | Private player availability periods, exposed only in an aggregated discovery-safe form. | Player owns; captains view availability only where their squad relationship permits it. |
| `recruitmentListings` | Verified LFT/LFO listings tied to an existing profile or squad. | Owner/captain manages; public sees only active listings and safe profile metadata. |
| `eventAnnouncements` | In-platform match-day updates. | Event staff publishes; public event viewers and affected registered squad captains receive the announcement. |
| `adminRoleRequests` | A user can request a platform role; owner decides. | Requester sees own request; only project owner sees all requests and can change platform roles. |

## Authority rules

The project owner is identified by the server-only `OWNER_OPEN_ID` value. Platform `admin` status grants moderation, health, and cross-organization operational visibility but **does not** grant the ability to promote administrators. Only the owner can grant, revoke, or decide an admin request. This protects against privilege escalation by an ordinary platform admin.

Organizer verification is a documented claim, not a commercial badge. It is never automatically granted, self-issued, or connected to payment. A verification decision is auditable and the public site exposes only the verified/unverified state—not submitted private notes.

## Analytics rules

Map analytics use only `Verified` team results and verified player-match statistics attached to a non-Draft event. Every output carries verified-match counts. Seasonal standings use an explicit organizer/admin-selected season and never invents participation, calculations, or elimination outcomes.

## Hosting and handoff

The preferred beginner path is to keep the existing managed hosting, attach a custom domain through the project’s Domains settings, and export source to a private GitHub repository. The downloadable package is intended for advanced external deployment, but it must state clearly that a non-Manus host needs replacements for managed OAuth, database, storage, scheduled callbacks, and secrets. It will contain source, migrations, configuration examples, and deployment documentation but excludes `.env` files, dependencies, logs, build output, and live data.
