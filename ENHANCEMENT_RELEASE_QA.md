# Enhancement Release QA Notes

## Visual verification

The enhanced authenticated account dashboard was checked at 1280×720 and 390×844. The card hierarchy, icon-led summary row, onboarding checklist, event-readiness state, watchlist, private Integrity Center shortcut, settings entry point, organization roles, private notifications, evidence status, and responsive action buttons render without visible horizontal overflow.

The Organizer Control Center was checked at 1280×720 and 390×844. The organization selector, template form, Draft-from-template panel, template empty state, and private audit panel retain readable labels and full-width touch actions on the phone breakpoint. The Integrity Center was checked at both sizes; record selection, private-report form, report empty state, and administrator queue scale to a single clear mobile column.

## Security and data observations

The first visual pass exposed `qa-captain-*` data from an interrupted disposable lifecycle test. Those records were removed with narrowly scoped cleanup SQL, and a follow-up diagnostic confirmed zero QA users and zero QA squads. The real squad at ID `90001`, **5 Warriors Fate / 5WF**, was preserved.

The visual account check also revealed a potential biography-clearing risk in the new settings workflow. The private overview now includes the saved biography and the editor hydrates from it, preventing an unchanged biography from being cleared during a settings save.

## Release constraints

The deterministic integrity diagnostic and cron-only callback are implemented and documented, but no persistent daily Heartbeat was created in this release. Its creation must follow the documented post-deployment confirmation workflow because it creates a recurring production callback.
