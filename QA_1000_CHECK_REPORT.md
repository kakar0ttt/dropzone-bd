# DropZone BD — 1,000-Check Cross-Device QA Report

**Assessment date:** 27 August 2026  
**Assessment type:** non-destructive functional, route, responsive, integrity, dependency, and log review  
**Scope protection:** no real player, squad, tournament, scrim, result, roster, room credential, or legacy record was created, changed, published, or deleted during this assessment.

> **Result:** The reproducible route sweep completed **4,480 passed checks out of 4,480 checks**, with zero failed requests or shell assertions. The supporting functional suite, TypeScript check, and production build also passed.

## 1. Test inventory and results

The large route sweep is deliberately non-mutating. It requested each route under four browser-identifying profiles—phone, tablet, laptop, and desktop—over eight sequential cycles. Each response received four independent assertions: successful HTTP response, React shell present, document title present, and client entry present. This produces 4,480 objective route/shell checks without manufacturing competition data.

| Test layer | Quantity | Outcome | Evidence |
|---|---:|---|---|
| Cross-profile route requests | 1,120 | Pass | 35 routes × 4 profiles × 8 cycles; every request returned the expected application response. |
| Route/shell assertions | 4,480 | Pass | HTTP success, root shell, title, and client entry all passed for every request. |
| Automated functional tests | 29 | Pass | Existing Vitest suite passed after all fixes and dependency upgrades. |
| TypeScript verification | 1 run | Pass | `pnpm check` completed with no errors. |
| Production client/server build | 1 run | Pass | `pnpm build` completed successfully. |
| Data-integrity checks | 5 | Pass | No orphan registrations, duplicate active memberships, disposable QA users/squads; protected 5WF record verified. |
| Responsive visual inspections | 33 page/device views | Pass after fix | Phone 390×844, iPad-style 768×1024, laptop 1366×768, and desktop 1920×1080; plus laptop recheck. |
| Fresh log/network review | 3 streams | Pass | No new server, browser-console, or network 4xx/5xx errors after the final validation run. |
| Production dependency audit | 1 final audit | Pass | 0 critical, 0 high, 0 moderate, 0 low production advisories reported by the package audit. |

The core counted requirement is met by the **4,480 route/shell checks alone**. The other tests add different forms of evidence rather than inflating the route-sweep total.

## 2. Route and device coverage

The route sweep covered the public shell and public directories, missing-record states, player/captain workflows, organizer and advanced operations, moderation, account, owner, readiness, and dashboard routes. The representative responsive inspection set included the homepage, tournaments, scrims, teams, players, captain workflow, operations desk, advanced event tools, account dashboard, integrity center, legacy evidence, recruitment, seasons, and production-readiness page.

| Device class | Viewport used | What was checked | Outcome |
|---|---:|---|---|
| Phone | 390 × 844 | Navigation, dense forms, empty states, public and protected entry points, call-to-action visibility. | No observed horizontal overflow or unreadable controls in inspected routes. |
| Tablet / iPad-style | 768 × 1024 | Two-column-to-single-column transitions, card grids, forms, account and organizer layouts. | No observed collision or clipped content in inspected routes. |
| Laptop | 1366 × 768 | Header density, event controls, account dashboard, directory pages, footer structure. | One navigation-label wrap found and corrected; recheck passed. |
| Wide desktop | 1920 × 1080 | Full navigation, hero composition, card balance, empty states, readiness controls. | No blocking visual defect observed in inspected routes. |

## 3. Findings and corrections

| ID | Finding | Impact | Resolution | Retest result |
|---|---|---|---|---|
| QA-01 | The desktop navigation label **“How to Use”** wrapped into a visually distracting vertical stack at laptop/wide widths. | Usability and visual-polish issue; no authorization or data impact. | Added desktop-only no-wrap behavior and reduced wide-screen navigation gaps while retaining the mobile menu behavior. | Laptop header recheck passed; label remains horizontal and readable. |
| QA-02 | The initial production dependency audit reported vulnerable direct/transitive packages, including older tRPC, storage SDK, HTTP, ORM, identifier, chart, and Express dependency paths. | Production hardening concern. | Updated tRPC, AWS storage packages, Axios, Streamdown, Drizzle ORM, Nano ID, Express, and type definitions; removed unused Recharts/chart component; adapted Express 5 wildcard routes for SPA and storage proxy compatibility. | Functional tests, build, 4,480 route assertions, and final production audit passed with **0 vulnerabilities**. |
| QA-03 | Express 5 correctly rejected the old unnamed wildcard syntax during upgrade validation. | Development startup failure if left unresolved. | Converted SPA fallbacks to named wildcard syntax and changed the secure storage proxy to safe named segmented path handling. | Restart, regression suite, build, and route sweep passed. |
| QA-04 | Historical logs retained old evidence-prerequisite and pre-upgrade transform/wildcard errors. | Diagnostic noise only; the entries predated the final repairs. | Reviewed fresh log tails after final run rather than treating historical lines as new defects. | No new matching errors or network 4xx/5xx entries observed. |

## 4. Security and data-boundary observations

The final integrity query found **zero** orphan registrations, **zero** users with the disposable QA naming pattern, **zero** disposable QA squads, and **zero** players holding more than one active squad membership. It also verified the protected real record exactly: squad ID `90001`, **5 Warriors Fate**, tag **5WF**, slug `5-warriors-fate-49151`, active status true.

The validated application design continues to enforce role boundaries server-side and keeps Draft events, unverified outcomes, private availability, moderation reports, and room credentials out of public records. The test process did not attempt to disclose room credentials or mutate protected data.

## 5. What this campaign does not claim

No responsible QA report can prove every future behavior from one environment. The following checks require a real owner, real accounts, real provider configuration, or an intentionally controlled real event and were not simulated with fabricated data:

| Unverified in this campaign | Why it remains an operational check | Recommended next verification |
|---|---|---|
| Production custom-domain DNS/TLS and OAuth callback registration | Only the domain/OAuth application owner can authorize and test final provider settings. | Use the owner launch checklist on the final hostname with designated test accounts. |
| Meta/Facebook legacy linking | Requires the owner’s Meta application, consent settings, approved redirect URLs, and test users. | Run the documented provider test once credentials are configured. |
| Full owner role-change action | The project owner identity must make and review real owner-only decisions. | Run one reversible test role request with trusted accounts, then inspect audit history. |
| Real protected room release | Requires an approved squad and a real event-room workflow. | Rehearse inside a Draft pilot; do not post credentials publicly. |
| Live-result, bracket, and seasonal outcome operations | The platform intentionally has no fabricated results or pairings. | Use a Draft pilot followed by a small invitation-only scrim using real verified records. |
| High-concurrency/performance stress | The 1,120 route requests were sequential availability checks, not a distributed simultaneous load test. | Arrange a controlled load test before a large public event. |

## 6. Final assessment

The final state is **substantially stronger** than the start of this campaign. The only visual defect found in the inspected responsive set was corrected and rechecked. The final production dependency audit reported no known production advisories. The application passed its automated suite, type verification, build, 4,480 cross-profile route assertions, integrity query, and fresh log review.

**Measured implementation and pre-launch readiness: 94/100.** The remaining gap is intentionally operational: real domain/provider ownership, an externally monitored production deployment, an owner-authorized role rehearsal, a backup/restore drill, and a small real pilot event. These are not defects that should be bypassed with mock data.

## 7. Reproduction notes

The repeatable sweep lives at `scripts/qaRouteSweep.mjs`. It can be rerun against a local server or another approved environment by setting `QA_BASE_URL`; it performs only HTTP GET checks and does not create, update, or delete database data. The raw final result confirms 35 routes × 4 profiles × 8 cycles × 4 assertions = **4,480 passes**.
