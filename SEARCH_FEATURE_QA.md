# Global Search QA Evidence

## Observed behavior

The global search entry point is visible in the desktop utility header with a **Search** label and keyboard shortcut hint. At a 390px phone viewport, the desktop-only label is intentionally compacted to a touch-accessible search icon positioned beside the navigation-menu control; it remains visible without crowding the brand.

The anonymous public search procedure returned the stored **5 Warriors Fate** record for `5W` with the type **Squad**, its `5WF` tag, district/organization context, and a direct `/teams/5-warriors-fate-49151` destination. A player search for `beiz` returned the type **Player**, its squad state, overall-rank state, role, district, and a direct player-profile route. These results confirm that overlapping names are identified by record type and contextual metadata rather than title alone.

## Validation boundary

The shared command menu is keyboard accessible through its trigger, **/**, or **Ctrl / ⌘ K**. The full interaction is a public read-only flow and exposes no room credentials, user IDs, email addresses, or unpublished tournament drafts.
