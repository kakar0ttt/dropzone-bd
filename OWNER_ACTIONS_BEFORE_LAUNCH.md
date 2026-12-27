# Owner Actions Before Launch

This checklist separates work the application can enforce from work that requires an account, domain, payment method, contractual decision, or manual real-world verification controlled by the owner.

| Owner action | Why it is external | Evidence of completion |
|---|---|---|
| Connect and verify custom domain DNS and HTTPS | Only the domain owner or authorized DNS administrator can edit these records. | The chosen domain opens over HTTPS and redirects follow the intended policy. |
| Register production OAuth callback URLs | OAuth providers require the owner’s application configuration and approval. | Production sign-in works at the final hostname without redirect mismatch. |
| Configure a real Meta/Facebook application, if legacy linking is used | Application ownership, consent, privacy policy, and review settings belong to the organization. | Test user can link through Meta with proper consent; exception workflow is assigned. |
| Choose a database/export recovery process | Recovery locations and access controls are organizational decisions. | Timestamped source/data export and a completed non-production restore drill. |
| Configure external uptime/error alerting | An alert destination must belong to a responsible person or team. | Alert delivery and acknowledgment test. |
| Assign operational owners | Product roles do not define real staff availability or accountability. | Named organizer, referee, admin, and escalation contact for each event. |
| Approve paid-event policy before collecting money | Payment provider, refund policy, legal/tax obligations, and local rules require owner review. | Written policy and configured payment provider; otherwise retain “payment confirmation only” boundary. |

## Recommended launch order

First, run a Draft rehearsal. Second, run an invitation-only free scrim with a small number of trusted squads. Third, review the runbook and browser-test matrix. Only then consider a larger public tournament. This sequence limits operational risk while the team learns the workflows.

## Backup note

The downloadable project ZIP is a **source-code handoff**, not a real-time backup of user-created database records or hosted files. Keep the source package, configuration inventory, database export procedure, and restoration instructions in a location controlled by the project owner. If the owner is subject to a Manus backup notice, follow the account-specific notice and official backup guidance; availability and eligibility cannot be inferred from this project alone. [1] [2]

## References

[1]: https://manus.im/backup "Manus Data Backup Tool"
[2]: https://help.manus.im/en/articles/16147892-service-change-overview-how-to-back-up-your-data "Manus Help Center: How to Back Up Your Data"
