# DropZone BD Role Test Matrix and Launch Verification

Run this matrix using distinct, authorized test accounts. Do not use an owner’s daily account for repeat testing, and do not change or delete real squads, player records, tournaments, results, or legacy claims.

> A passing automated test confirms a contract. A passing browser test confirms that a person can use the contract safely.

| Role | Browser checks | Expected boundary | Sign-off owner |
|---|---|---|---|
| Visitor | Browse public tournaments, seasons, rankings, recruitment, rules, player and squad pages. | Cannot see Draft records, room data, private availability, private reports, or account data. | Admin |
| Player | Create/update profile, set availability, create LFT, submit permitted evidence. | Cannot create a squad for someone else, see private room credentials, or review own evidence. | Player lead |
| Captain | Create/maintain own squad, invite roster members, register team, check in, request substitution. | Cannot approve registration, alter verified standings, or access another squad’s room data. | Organizer |
| Organizer | Create a Draft, configure event, review registrations, publish announcement, create progression entries. | Can work only within authorized organization/event scope; cannot grant platform roles. | Admin |
| Referee | Review results and disputes within assigned authority. | Cannot alter user roles, publish unverified outcomes, or access unrelated organization data. | Organizer |
| Administrator | Review verification/moderation queues and manage permitted platform controls. | Cannot become owner or grant/revoke roles unless separately configured as owner. | Project owner |
| Project owner | Review role requests, change platform roles with a reason, run health checks, inspect launch controls. | Cannot remove own critical access through the normal role interface. | Project owner |

## Release gate

| Check | Pass criteria | Evidence to retain |
|---|---|---|
| Automated verification | Test suite, TypeScript check, and production build complete successfully. | Command output / release note. |
| Production domain | Primary and custom domain open via HTTPS and route to the intended release. | URL, timestamp, screenshot. |
| Authentication | Authorized sign-in completes on the production hostname and sign-out invalidates the visible session. | Browser observation from designated test account. |
| Data boundaries | Anonymous/public routes omit private records; protected procedures reject unauthorized calls. | Role-test observations and API test results. |
| Pilot workflow | Draft pilot completes from configuration through archive with no public result created. | Pilot checklist and retrospective. |
| Recovery | Current source/export copy exists; restoration exercise is documented for a non-production target. | Export location and drill notes. |
| Monitoring | A named person receives and acknowledges an external uptime/error alert test. | Alert receipt and escalation contact. |

## Required launch decision

The project owner should sign off only when every row is recorded as **Pass**, **Not Applicable**, or **Blocked with an owner and date**. A missing test must not be silently treated as a pass.
