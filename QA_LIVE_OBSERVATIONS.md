# Live QA Observations

## Visitor navigation — 2026-08-22

- The public homepage loaded at `https://dropzonebd-grdeavdd.manus.space/` with the main navigation, carousel controls, public call-to-action links, leaderboard entry points, tournament schedule links, and rules links present.
- The **Tournaments** navigation link routed successfully to `https://dropzonebd-grdeavdd.manus.space/tournaments`.
- The public tournament directory loaded without a runtime error and displayed an explicit empty-state message: **“No verified tournaments yet.”** The page correctly directs organizers to the workspace rather than inventing competition records.
- Authentication note: the platform uses Manus OAuth/session cookies, not native email/password accounts; email/password validation is therefore outside the configured product flow.

The **Rankings** route loaded successfully and showed the role/category tabs alongside an explicit no-evidence state. The **Rules & integrity** route also loaded successfully, with readable public scoring, roster, evidence, review, and appeals sections. Neither route produced an observed client-facing rendering or routing failure during the navigation pass.

Desktop screenshots of the homepage, tournament directory, rankings, and rules pages showed stable tactical layouts, visible primary actions, and no observed overlap. At a 390×844 phone viewport, the primary mobile shell and page headings remained readable and the carousel controls remained visible. The rankings category strip intentionally scrolls horizontally, although the final tab is visually clipped at the edge of the first viewport; it remains a usability follow-up rather than a confirmed functional failure.

The homepage **Enter Competition** call to action routed correctly to `/dashboard`. As an unauthenticated visitor, the workspace rendered its intentional sign-in gate rather than exposing organizer controls. No **Join Discord** call to action exists in the current public content, so that specific route could not be tested.

A same-origin browser fetch of the live homepage returned **HTTP 200** in approximately **461 ms**. Shell-level HTTPS timing was unavailable because the sandbox’s direct TLS connection attempts timed out before a handshake, while browser navigation and same-origin fetch continued to succeed. Unauthenticated probes of the administrator diagnostic endpoint and protected room-credential endpoint both returned authorization errors rather than data.

During the live-site route check, `/tournaments/dropzone-open` still displayed the earlier static showcase detail. This is expected until the QA autofix is published; the corrected local development route is tested separately before release.

After checkpoint `b8acfcb9` was saved, two cache-busted production checks still returned the pre-release static tournament detail. The local development route correctly returned the database-backed not-found state. The post-release report therefore records a **production propagation delay** rather than claiming that the live replacement was already verified.

The live deployment metadata request was also routed through the application shell and referenced frontend bundle `index-DMIUynV4.js`, while the local QA production build produced the later standings-autofix bundle. This confirms that the currently served public frontend has not yet switched to the QA release; no further application-code retry will resolve that deployment propagation state.

After the deployment service confirmed completion, the same cache-busted production route displayed the expected database-backed **“Tournament record not found”** state. The public site is now serving the QA autofix rather than the legacy static showcase detail.

In the complete post-release sweep, the cache-busted production homepage and **Rankings** route both loaded successfully with their expected public navigation, carousel/category controls, and explicit empty-state messaging.

The post-release **Rules & integrity** and **Tournaments** routes also loaded successfully. The tournament directory preserved its intentional “No verified tournaments yet” state and continued to direct visitors toward the authenticated organizer workspace rather than manufacturing event data.

The post-release 390×844 visual regression set covered the homepage, Tournaments, Rankings, Rules, and corrected tournament-detail fallback. The only identified mobile usability issue was the rankings category rail; it was fixed with touch-scroll support, and the repeatable phone check confirmed that scrolling exposes the final **Rookie** category.

The final live production phone-viewport check used a fresh isolated browser and confirmed the rankings rail overflowed intentionally, scrolled from `0` to `39` pixels, and fully exposed **Rookie**. The final production **Enter Competition** CTA also routed to `/dashboard`, where the unauthenticated command-center gate remained intact.

The concluding live 390×844 production sweep passed all six required routes without horizontal page overflow: homepage, Tournaments, Rankings, Rules, protected `/dashboard` CTA destination, and the corrected `/tournaments/dropzone-open` fallback. Each route returned its expected public or access-gated content marker after hydration.
