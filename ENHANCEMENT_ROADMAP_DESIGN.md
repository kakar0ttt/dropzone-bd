# Enhancement Roadmap Design

## Account experience

The visual account dashboard remains the private home for a signed-in user. New onboarding, profile settings, notification preferences, watchlist entries, and readiness status will be attached to the authenticated user ID and never exposed in public directories. Icons improve recognition, but role boundaries remain server-enforced rather than inferred from the user interface.

## Operational trust

Organizer templates will store reusable public configuration defaults only; publishing an event still requires the existing organization authority and creates an independent event record. Audit entries will be append-only, will record an actor, entity, action, timestamp, and human-readable context, and will not store room credentials, private identity tokens, or evidence image contents.

Reports will be privately visible to the submitting user and authorized platform reviewers. They will not create public accusations, ratings, or user-generated claims. Review actions will remain restricted to administrators and will be recorded in the audit trail.

## Stability design

Write-rate protection will be enforced server-side for sensitive create and review mutations. A deterministic daily database-integrity health check is appropriate for the managed production service: it needs no artificial intelligence, no always-on process, and must use a platform-managed scheduled request rather than an in-process timer. Its handler will be idempotent, cron-only, and return a concise status JSON. A durable settings row will retain its schedule task identifier and the latest health outcome. The schedule can be enabled only after its handler is deployed.

## Data minimization

| Feature | Owner | Public exposure |
|---|---|---|
| Onboarding and preferences | Signed-in account | None |
| Watchlist | Signed-in account | None |
| Event readiness | Signed-in participant or authorized staff | No room credentials; public only where event data is already public |
| Organizer template | Owning organization staff | None until used to create a separately published event |
| Audit log | Authorized organization staff or platform administrator | No room credentials, Facebook IDs, session data, or raw evidence content |
| Moderation report | Reporter and platform administrator | Not public |
| Health checks | Platform administrator | Private health summary only |

## Additive persistence model

| Table | Purpose | Key safeguards |
|---|---|---|
| `accountPreferences` | One private settings record per account, including notification choices and onboarding dismissal state | Unique user ownership; no public queries. |
| `savedFollows` | Private player, squad, tournament, or tryout watchlist records | Unique per user/entity pair; server validates the target is an existing public record before saving. |
| `eventTemplates` | Organization-owned reusable event defaults | Owner-only creation, editing, and use; templates never publish an event by themselves. |
| `operationalAuditLogs` | Append-only operational history | Stores actor and action metadata, omits room credentials and raw evidence content, and is visible only to organization staff or administrators. |
| `moderationReports` | Private, structured reports on evidence, roster, event, or conduct concerns | Reporters see only their own submissions; only platform administrators can review all reports. |
| `mutationRateLimits` | Database-backed short write windows for sensitive account and competition actions | Indexed by user and action, so protections work across autoscaled application instances. |
| `platformHealthSettings` | One durable record for the integrity schedule identifier and latest outcome | Administrator-controlled; stores the scheduled task identifier, never user session data. |
| `platformHealthRuns` | Bounded history of deterministic integrity outcomes | Administrator-only read access; no player-private content in summaries. |

The health task will run once daily at **03:00 UTC**, use a platform-managed authenticated scheduled request, and be idempotent. It will be created only after the callback handler is deployed, and its saved task identifier will be used for all lifecycle operations.
