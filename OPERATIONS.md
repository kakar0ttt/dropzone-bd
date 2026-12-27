# DropZone BD Operations Guide

## Publishing and hosting

The application is configured for managed hosting with its database, secure sign-in flow, and file-storage integration. Before publishing, use the project preview to test all public pages and the organizer workspace. Create a project checkpoint after final validation, then use the **Publish** button in the project interface. The hosting system will provide a secure public address; a custom domain can be attached later from the project settings.

For launch, keep the default autoscaling hosting mode. This platform stores competition records in the managed database and does not depend on a continuously running process. If a future feature needs a continuous live-score relay or long-lived real-time connection, evaluate the persistent hosting option before enabling it; the current product does not require that cost or complexity.

| Launch task | Owner | Completion standard |
|---|---|---|
| Configure project name and icon | Platform owner | The public title, browser metadata, and project icon use the DropZone BD brand. |
| Create the first administrator | Platform owner | Sign in with the owner account; the built-in owner account receives administrative access. |
| Test public routes | Platform owner | Homepage, tournaments, rankings, players, teams, tryouts, rules, and match center load on mobile and desktop. |
| Test organizer sign-in | Organizer | Sign in, create an organization, and save a tournament draft. |
| Publish | Platform owner | Create a checkpoint, then select **Publish** in the project interface. |
| Connect a domain | Platform owner | Add a custom domain through the project settings and complete the displayed DNS instructions. |
| Test scrim tiers | Platform owner and organizer | Publish one Free Scrim and one Paid Scrim; confirm the fee disclosure, payment state, registration capacity, and standings logic. |

> The site should not publish illustrative profile, squad, ranking, or match content as real competitive records. Replace the clearly marked preview records only with information submitted and reviewed by participating organizations.

## Information governance

Every record needs a named source and a clear status. Organizations should own their public identity, tournament organizers should own their event configuration, captains should own roster confirmation, and referees should own review decisions. The platform owner should not alter a final result without preserving the original submission and the decision rationale.

| Information type | Submitted by | Reviewed by | Public state |
|---|---|---|---|
| Player profile and PUBG Mobile UID | Player | Platform administrator or designated verifier | Verified only after the stated verification check |
| Team roster | Captain or organization manager | Organizer at roster lock | Active, released, or pending membership record |
| Tournament configuration | Organizer | Platform administrator for featured events | Draft, registration state, live, completed, or archived |
| Match result | Captain, statistician, or organizer | Referee | Submitted, Under Review, Verified, or Contested |
| Evidence file | Result submitter | Referee | Connected to the relevant match and result, not placed in a public chat thread |
| Tryout listing | Team organization | Platform administrator if reported | Open or closed listing with controlled applications |

All event times should be stored in UTC and displayed in Bangladesh Standard Time for public competition pages. Keep original evidence files in secure object storage and expose only the approved public link or decision summary. Never publish national ID, birth documents, private phone numbers, raw UID verification documents, or private appeal discussions.

## How organizers collaborate on tournaments and scrims

The recommended operating model is a **shared network of verified organizations**, not a single central organizer that manually maintains every event. Each organization creates its own profile, then uses the organizer workspace to save a draft with its own map rotation, scoring preset, eligibility rules, roster-lock date, and evidence policy. The platform owner can feature verified events without taking ownership of the organizer’s operational decisions.

### Recommended event workflow

1. **Organization setup.** An organizer signs in and creates an organization profile. The organization name, district, description, and public media links establish accountability for future events.
2. **Event draft.** The organizer saves the tournament or scrim configuration before promotion. Select one of the supported formats—Scrim, Community Cup, League, University, District, or Qualifier—and publish the placement points, kill-point value, compensation points, map rotation, roster lock, eligibility, and evidence policy.
3. **Roster and registration review.** Captains submit their squad’s roster. The organizer confirms eligibility before the lock date, and every late change becomes a documented decision rather than an informal chat message.
4. **Lobby operations.** The organizer assigns a Referee, opens check-in, and records the lobby’s status. Use the public match states exactly as **Scheduled**, **Check-in Open**, **Results Submitted**, and **Verified**.
5. **Result submission.** Captains or assigned statisticians submit placement, eliminations, and evidence. The result must use one of four internal/public review states: **Submitted**, **Under Review**, **Verified**, or **Contested**.
6. **Appeals.** A team files a Contested result within the published event deadline. The referee’s final decision should include a short rationale, evidence references, and a timestamp. The original record remains in the audit trail.
7. **Archive and ranking eligibility.** Only Verified results count toward public standings and rating calculations. Ratings must always show the verified-match sample-size warning next to the number.

## Data-entry standards

To keep rankings trustworthy, use the same source data field names across all organizations. A result submission should include the tournament, match number, map, squad, placement, eliminations, placement points, elimination points, compensation points, penalties, total, evidence file references, and reviewer decision. Player-level statistics should include kills, damage, assists, knocks, revives, survival time, and whether the statistic is verified.

| Field | Rule |
|---|---|
| Team name | Use the approved squad identity, not an unofficial abbreviation. |
| PUBG Mobile UID | Store once in a protected player profile; never put private proof in a public news post. |
| Placement | One unique placement per squad in the same match. |
| Score | Calculate from the published event configuration, not from an organizer’s memory. |
| Evidence | Attach to the match result and retain the file link plus original submit time. |
| Status | Do not call a result Verified until the evidence and reviewer decision are complete. |
| Ranking | Do not show a rating without its verified-match sample-size warning. |

## Scrims: Free Scrim and Paid Scrim operating model

The **Scrims** section separates practice events into two visible tiers. A **Free Scrim** has a zero entry fee and assigns every registration the **Not Required** payment state. A **Paid Scrim** requires the organizer to publish an entry fee and payment instructions before it opens; registrations begin as **Pending Payment**, move to **Payment Submitted** after the captain enters a payment reference, and can then be marked **Paid**, **Waived**, or **Failed** by the organizer.

The current release deliberately records payment status without collecting funds through the platform. This keeps the competition record auditable while allowing organizers to use their existing approved payment method. Do not put sensitive bank, card, wallet PIN, national identity, or private contact data in the public payment instructions. Add a supported payment provider only after its account ownership, refund policy, transaction logging, and participant support process are agreed.

| Scrim operation | Free Scrim | Paid Scrim |
|---|---|---|
| Organizer configuration | Maps, capacity, roster lock, eligibility, and evidence policy | The same, plus entry fee and payment instructions |
| Initial payment state | Not Required | Pending Payment |
| Captain action | Register a verified squad | Register a verified squad, then submit a transaction reference |
| Organizer action | Approve or waitlist, then assign a lobby | Review confirmation, mark Paid/Waived/Failed, approve or waitlist, then assign a lobby |
| Provisional standings | Includes Submitted, Under Review, and Verified results; excludes Contested results | The same |
| Official standings | Includes **Verified** results only | The same |

### Automatic scrim results and standings

The platform recalculates standings from submitted match-result records rather than accepting an organizer-entered total table. On every result submission, the **Provisional standings** update automatically for non-contested rows. After the referee marks a result **Verified**, that row also contributes to the **Official standings**. A **Contested** result contributes to neither table until it is resolved. The primary order is total points, followed by eliminations, then wins; the public page explains which table is provisional and which is official.

## External organizer onboarding checklist

Use this checklist when partnering with a tournament host, university club, district community, or regular scrim organizer.

| Step | What to request | Why it matters |
|---|---|---|
| Verify organizer | Organization name, decision-maker, public social channel, and district | Establishes a responsible source for event records. |
| Agree on rules | Format, scoring, map rotation, roster lock, evidence policy, appeals deadline | Prevents a dispute caused by a missing or changing rule. |
| Define staff | Organizer, Captain contact, Referee, and appeals reviewer | Separates event creation, result submission, and final review. |
| Choose data owner | Identify who submits each lobby result and who confirms it | Keeps audit history consistent. |
| Publish event | Share the permanent event page rather than a screenshot-only announcement | Gives every squad one authoritative source. |
| Close event | Confirm all disputed results, archive the rule set, and release Verified standings | Makes later rankings and historical comparisons defensible. |

## Player legacy and screenshot-evidence ranking

DropZone BD uses a **player legacy claim** to prevent one person from opening multiple ranking identities. A player must create a platform player profile, then connect Facebook Login. The platform records Meta’s app-scoped user ID as a unique key: one app-scoped ID may claim one player legacy record. This connection is an account-linking control, not proof of a person’s real-world identity, age, PUBG Mobile ownership, or tournament eligibility. Do not use it as a substitute for roster, UID, or evidence review.

The initial screenshot process is deliberately **no-paid-service**. Players upload a PNG, JPG, or WebP screenshot up to 5 MB. Local text reading runs in the player’s browser to prefill fields; the player must check the values before submission. The server stores the evidence with a cryptographic file fingerprint, so an identical screenshot cannot be submitted twice. An administrator then marks the evidence **Accepted**, **Rejected**, or **Duplicate**. Only Accepted evidence contributes to the public player evidence index.

| Safeguard | Operating rule |
|---|---|
| One identity claim | One Meta app-scoped ID has a database-unique mapping to one player legacy. There is no self-service transfer or unlink feature. |
| Account recovery | A lost-account, duplicate, or fraud case is set to Recovery Pending and decided only by a platform administrator with a reason recorded. |
| Screenshot integrity | Retain the original stored file, its SHA-256 evidence fingerprint, upload time, claimed statistics, local OCR text when available, and reviewer decision. |
| Ranking eligibility | Pending, Parsed, Needs Review, Rejected, and Duplicate evidence never affect the ranking. Accepted evidence alone is aggregated. |
| Rating transparency | Every displayed score must state its accepted-screenshot count. This is an evidence sample size, not a claim of every match the player has played. |
| Reviewer independence | The person submitting evidence cannot accept it. Administrators should not accept their own records; delegate that review when possible. |

### Facebook Login launch setup

The platform’s Facebook Login endpoints are `/api/facebook/login` and `/api/facebook/callback`. In Meta for Developers, add the final published callback URL as a valid Facebook Login redirect URI before inviting players to connect. Keep the App Secret only in the platform’s server-side secret manager. Do not show an access token, app-scoped ID, or private Facebook profile data in the public interface. If the Meta app is not approved or the callback domain changes, leave player legacy claiming disabled and continue with manual organizer verification rather than bypassing the one-player rule.

### Ranking formula and review threshold

For each accepted screenshot, the initial score combines confirmed kills, assists, damage, placement, and survival time. The system ranks by aggregated score, then kills, then accepted-evidence count. This is an evidence-based starter index, not a replacement for tournament match data. Before presenting it as the primary national ranking, set a published minimum such as five Accepted screenshots across at least three organizer-confirmed events, and keep a separate tournament-results ranking for verified official competition.

## Scaling the platform

Start with a small verified organizer cohort: one regular scrim host, one university organizer, and one district tournament organizer. Review the data quality after two event cycles before allowing unverified open event creation. In the next development cycle, add organization invitations, per-event staff assignment, roster approval screens, secure evidence uploads, and referee decision history directly in the interface. Add automatic stat ingestion only when the source is authorized and produces data that can be audited.

The platform should retain a simple principle as it grows: **every placement, elimination, and ruling must have a visible source, a published scoring rule, and a preserved review history.**
