# Roadmap Feature Design

## Additive records

| Record | Purpose | Data minimization and ownership |
|---|---|---|
| `platformNotifications` | In-product alerts for invitations, check-in changes, room releases, result review, and disputes. | Each record belongs to exactly one recipient user; the payload stores only a short message and an internal route. |
| `tournamentCheckIns` | Captain attendance response for an approved squad during an open check-in window. | One record per tournament/squad. The submitting captain and timestamp are retained for audit. |
| `organizationInvitations` | Pending, accepted, declined, or revoked organization staff invitations. | Invitation targets an existing user and can grant only Organizer or Referee access after acceptance. |

Existing `tryoutApplications` already supports `Applied`, `Shortlisted`, `Accepted`, `Declined`, and `Withdrawn`; it only needs guarded review procedures and a richer read model. Existing result tables support public verified player/squad match history and comparison without changing historical scoring records.

## Permission boundaries

| Action | Permitted actor | Explicit boundary |
|---|---|---|
| Read or mark own notifications | Recipient | Cannot read another user’s notifications. |
| Check in a squad | Its active Captain; organization owner when operating the event | Requires an approved registration and a tournament whose status is `Registration Open` or `Live`. |
| Review a tryout applicant | Owner or organization Organizer/Captain with squad authority | An applicant cannot review their own application. |
| Invite event staff | Organization owner | Invitations become access only when the target accepts them. |
| View comparison/history/filter pages | Public visitor | Only active squads, public profiles, verified match results, and published event metadata are returned. |

## External delivery boundary

The site can deliver all status updates through the in-product notification center immediately. A Discord webhook is intentionally not configured because the project has no Discord integration or webhook credential. The production service will not attempt outbound Discord delivery until an organization-owned webhook URL is supplied through the project’s secret configuration.
