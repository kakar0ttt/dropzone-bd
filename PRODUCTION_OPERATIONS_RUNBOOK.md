# DropZone BD Production Operations Runbook

**Owner:** Project owner. **Operational scope:** real tournaments, scrims, registrations, evidence, standings, roster substitutions, announcements, disputes, and access reviews.

> This document is a working procedure. It does not replace judgment by an organizer, referee, or owner, and it must not be used to create fake competition records.

## 1. Operating principle

Every public result must be traceable to an authorized workflow: an organizer records it, a referee or authorized reviewer verifies it, and the application publishes only the verified state. Room identifiers and room passwords are never placed in announcements, screenshots, public documentation, or external chat channels.

| Phase | Accountable role | Required action | Stop condition |
|---|---|---|---|
| Pre-event | Organizer | Create a **Draft** event and complete configuration. | Do not publish if format, scoring, roster lock, evidence policy, or cancellation plan is unclear. |
| Registration | Organizer | Review each squad with a written status note. | Do not approve a squad with unresolved eligibility or roster issues. |
| Match day | Organizer and referee | Check attendance, share factual updates, release protected rooms, and review results. | Pause the affected match when identity, room access, or evidence is contested. |
| Post-event | Organizer and admin | Resolve disputes, confirm verified standings, record lessons, and archive documents. | Do not call an outcome final while a material dispute remains open. |

## 2. Pre-event procedure

Create every new competition as a **Draft**. A Draft event is the safest pilot and review state because it is excluded from public competitive records. Confirm the event’s title, organizer, maps, start/end time, placement points, kill value, capacity, eligibility, evidence policy, roster lock, and cancellation contact before publishing.

The organizer should use the ordinary event controls to approve or reject registrations. Each decision needs a factual note. Before publishing, the referee should review the scoring configuration, and the owner should verify that administrator access has been assigned only to trusted accounts through the Owner Center.

## 3. Match-day procedure

Thirty minutes before check-in, publish an in-platform announcement to the appropriate audience. Use the **Public** audience for schedule or delay messages, and **Registered Squads** only for approved-captain operational updates. Neither audience may receive room passwords or private identifiers.

Open the check-in board, confirm each approved squad’s status, and record late or absent status through the event workflow. Release room information only to authorized approved squad flows. The organizer records reported results; a referee verifies them against submitted evidence before standings become final.

| Situation | Immediate response | Record required |
|---|---|---|
| Room has not been released | Verify check-in and registration status; use protected room workflow. | Audit trail or staff note. |
| Wrong score is submitted | Keep result unverified; correct or reject through authorized review. | Review note and supporting evidence. |
| Roster-lock exception | Captain submits a substitution request; staff approve or reject it. | Decision note; approval does not silently change the roster. |
| Match delay or cancellation | Publish factual update; preserve submitted evidence and status. | Announcement, decision note, and reschedule/cancellation record. |
| Dispute | Stop final publication for the affected outcome until reviewed. | Dispute reason, evidence, and resolution note. |

## 4. Post-event procedure

Confirm that each published standing is based on verified results, then resolve remaining disputes before labeling the competition final. If an event contributes to a season, add it only when it is non-Draft and has valid verified results; recompute seasonal standings only after that review.

Within 24 hours, review the Integrity Center and platform health status. Record issues such as confusion over check-in, delayed evidence, or unclear announcements. Convert each finding into a documented workflow change before the next event.

## 5. Incident escalation

The organizer owns immediate communication, the referee owns result verification, the administrator owns platform-level moderation and verification queue decisions, and the project owner owns role changes, launch decisions, and any emergency suspension decision. Do not bypass these boundaries because a chat message requests an urgent exception.

For a suspected credential exposure, stop sharing the affected information, regenerate/reissue the event-room information through the protected workflow, restrict access if necessary, and record the incident privately. Never post an accusation publicly while evidence is under review.

## 6. Runbook rehearsal

Before every major public event, run one short Draft rehearsal with designated test accounts. Exercise registration review, roster lock, check-in, protected room access, result verification, dispute submission, announcement publishing, and final review. Archive the rehearsal; do not turn it into a public ranking, bracket, or historical result.
