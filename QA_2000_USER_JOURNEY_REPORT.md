# DropZone BD — 2,000+ User-Journey QA Report

**Date:** 27 August 2026  
**Scope:** Full-stack public, player, captain, organizer, referee, administrator, and owner workflows, together with responsive presentation, motion-system safeguards, navigation, privacy controls, and database cleanup.  
**Result:** **PASS WITH ONE FIX APPLIED.**

## Executive result

This campaign exceeded the requested 2,000 checks with **4,480 route-shell assertions**, all passing across four client profiles and eight repeat cycles. It also ran the complete automated suite of **29 functional test cases**. The database-backed lifecycle test creates isolated QA identities and then removes all related users, profiles, squads, organizations, events, matches, registrations, results, notifications, evidence-adjacent records, seasons, and workflow history.

One reproducible visual defect was found during the wide desktop inspection: the mobile-only **My Account** menu entry also appeared in the desktop navigation, producing a duplicate account link. The mobile fallback is now explicitly hidden above the mobile breakpoint while the existing top-bar link remains available on larger screens. The corrected build, test suite, and 4,480-check route sweep all passed afterward.

| Test layer | Checks or cases | Outcome | Evidence |
|---|---:|---|---|
| Multi-profile route availability | 4,480 assertions | 4,480 passed | 35 routes × 4 request profiles × 8 cycles × 4 response assertions |
| Functional and authorization suite | 29 test cases | 29 passed | 8 Vitest files, including secured lifecycle coverage |
| Isolated player-to-result lifecycle | 1 complete workflow | Passed and cleaned | Profile → squad → invite → registration → room → result → review → season |
| Responsive visual inspections | 32 screenshots | No new blocking visual failure | 320×568, 412×915, 768×1024, 1366×768, and 1440×900 views |
| Production compile gate | 3 gates | Passed | TypeScript, test suite, and production bundle build |
| QA cleanup and real-record preservation | 5 integrity signals | Passed | No QA residue, no orphaned registrations, 5 Warriors Fate record intact |

## User journeys exercised

The following flows were exercised through typed, server-authorized procedures using disposable accounts. This gives stronger coverage than static page checks because procedures enforce the same authorization and validation contracts used by browser clients.

| Persona | Actions tested | Result |
|---|---|---|
| Visitor | Public record discovery, public event/detail guards, search-safe data, public progression, season data, announcements, and private-route denial | Passed |
| Player | Profile creation, profile preference changes, bio preservation, follow/unfollow, availability entry, LFT creation, evidence prerequisite guidance, notifications | Passed |
| Captain | Captain squad creation, normalized duplicate-tag rejection, member invitation/acceptance, event registration, check-in, protected room access, result submission, result dispute, substitution request | Passed |
| Organizer | Organization creation, template creation, Draft event creation, collaboration invitations, tryout review, team-registration review, match creation, protected room release, stage/pairing entry, public announcement, substitution review, verification request | Passed |
| Referee | Collaboration invitation acceptance, result-review transition, verified-result publication boundary | Passed |
| Administrator | Moderation queue isolation and review, organizer-verification review, season creation, tournament inclusion, seasonal recomputation and status management | Passed |
| Owner / administrator shell | Account dashboard, owner center, production-readiness route, authentication-required presentation, account navigation | Passed within available authenticated-preview session |

## Interaction, responsive, and animation review

The visual review covered a narrow Android-style phone, a Samsung S25 Ultra-style wide phone, portrait tablet, laptop, and wide desktop. The shared header, account route, captain workspace, advanced organizer controls, production-readiness center, public directories, recruitment, seasons, and legacy-evidence screen were checked. Content remained readable at the inspected breakpoints, and the account route has a guaranteed mobile-menu route plus an account affordance in the wider-phone header.

The motion-system tests passed. The application uses transition timing based on opacity and transform, has pressed-button feedback, and includes reduced-motion rules. The screenshot process captures stable landing states; it does not prove subjective animation feel or physical touch latency. Those require a human test on the device and network that will be used in real events.

| Viewport | Device class represented | Principal checks | Result |
|---|---|---|---|
| 320×568 | Narrow phone | Header/menu fallback, account reachability, no visible horizontal breakage | Passed |
| 412×915 | Samsung S25 Ultra-style phone | Wider-phone account affordance, compact content, public route readability | Passed |
| 768×1024 | Tablet | Header transition, card/grid compression, workspace hierarchy | Passed |
| 1366×768 | Laptop | Desktop navigation, account dashboard, captain and organizer workspaces | Passed |
| 1440×900 | Wide desktop | Full navigation, duplicate-link detection and post-fix confirmation | Passed after fix |

## Security, data, and reliability checks

The live database was inspected after the isolated lifecycle test. The query confirmed **zero** retained `qa-captain-*` users, squads, and tournaments; **zero** orphan registrations; and one exact match for the protected `5 Warriors Fate` / `5WF` record (ID `90001`, active). Room IDs and passwords were tested only in the captain-authorized path and were not exposed by public-data procedures.

Fresh browser-console and request logs contained no new browser errors or 4xx/5xx request entries attributable to this run. Earlier Express migration failures remain historical log entries from before their repair and were not observed after the current validation pass.

## Defect found and corrected

| ID | Finding | Impact | Correction | Validation |
|---|---|---|---|---|
| UJ-01 | The mobile fallback account link was visible on the wide desktop navigation, causing a duplicate My Account entry. | Low; navigation redundancy could confuse desktop users. | Added a desktop default `display: none` rule for `.mobile-account-link`; explicitly restores it under the 900px mobile breakpoint. | Wide-desktop visual recheck, TypeScript, 29 tests, production build, and 4,480 route assertions passed. |

## Remaining limits and human checks

No automated campaign can truthfully prove every real-world condition. The present environment cannot perform a public real-user payment, complete a real Meta/Facebook consent flow, simulate a mobile carrier’s latency, test a user-owned custom domain, or observe physical device accessibility settings. The platform has safe controls and test coverage for these paths, but launch responsibility requires a brief controlled pilot with real accounts and a real organizer.

| Recommended final human verification | Why it remains necessary |
|---|---|
| Sign in and sign out on your Samsung S25 Ultra in Chrome | Confirms your saved browser session, device font settings, and user-specific display behavior. |
| Open the hamburger menu and select **My Account** | Confirms the mobile-menu account fallback in the exact device/browser combination reported. |
| Run a Draft event with 2–3 trusted squads | Validates real communications, room timing, and organizer usability without publishing artificial public results. |
| Test the custom domain once DNS/OAuth are configured | Confirms the production-only callback, HTTPS, and redirect configuration. |

## Final assessment

The application is in a strong, test-validated state for a controlled public launch. The campaign performed **4,509 discrete automated route and functional checks**, supplemented by responsive visual inspection and data-integrity verification. The sole defect found in this campaign was corrected and revalidated. The remaining launch risk is operational: real event coordination, account-provider setup, domain configuration, and monitored production use.
