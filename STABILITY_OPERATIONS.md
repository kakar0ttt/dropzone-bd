# DropZone BD Stability Operations

## Built-in safeguards

The enhancement release applies database-backed write-rate limits to sensitive account, squad, registration, check-in, room-release, score, review, dispute, template, and moderation operations. Limits are per account and action in a five-minute window. They reduce accidental duplicate submission and basic write flooding without replacing server-side authorization checks.

Operational changes are also captured in an append-only audit trail visible only to authorized organization operators and platform administrators. The audit trail records a concise action summary, accountable actor, UTC timestamp, and non-sensitive metadata. It intentionally never stores room IDs, room passwords, Facebook credentials, or raw evidence content.

## Integrity diagnostic

Platform administrators can call `platformHealth.runNow` from the authenticated application contract to run a deterministic, read-only integrity check. It records a compact snapshot in `platformHealthRuns` and updates the `daily-integrity` status record. The check covers user, active-squad, and registration counts together with orphan notification, follow, and registration references plus duplicate active squad tags.

> An **Attention** result is a review signal, not an automated deletion instruction. Data must be inspected before any corrective action is taken.

The cron-only endpoint is `/api/scheduled/platform-integrity`. It accepts only an authenticated platform heartbeat task whose durable task UID matches `platformHealthSettings.scheduleCronTaskUid`. It is idempotent and returns an explicit JSON error response if execution fails.

## Activating the daily check after publication

The source is ready for a project-level daily Heartbeat but no recurring job was created in this release. Activating it must happen **only after the release is deployed and a project administrator confirms the intended schedule**, because it creates a persistent production callback.

Use a UTC six-field schedule such as `0 0 3 * * *` for 03:00 UTC. After creating the Heartbeat, store its returned task UID in the single `platformHealthSettings` row whose key is `daily-integrity`; the callback will skip safely until that UID is present and matches. Maintain at least the latest 12 health runs for visibility; archive older records only under a separately approved retention policy.

## Backup and incident practice

The database is the record of competition operations, so export or back up the production database through the host’s approved database-management path before destructive schema or data remediation. Review audit entries, health runs, and server logs first. Never use a health-check result to automatically alter user, squad, registration, result, evidence, or room-credential data.
