# Personal Dashboard Design

## Purpose

The personal dashboard is a private account home for each authenticated user. It is intentionally distinct from the Command Center’s task launcher and from Captain or Organizer operations: it summarizes the user’s identity and activity, then routes them to the correct focused workspace for changes.

## Data and authority model

| Dashboard area | Source | Privacy boundary |
|---|---|---|
| Account summary | Authenticated session identity | Only the current user can see their name, email, role, and account timestamps. |
| Player identity and evidence | Current-user player legacy and evidence procedures | The page shows only the signed-in user’s profile and submitted evidence states. |
| Squad and competition activity | Captain workspace query | The page displays only memberships, captain-led squads, own registrations, room-access summaries, and check-in opportunities already authorized for the current user. |
| Organization activity | Current-user organization and collaboration queries | The page lists only owned organizations, accepted roles, and invitations addressed to the current user. |
| Notifications | Recipient-only notification query | The unread count and recent notices stay recipient-scoped. |
| Logout | Existing OAuth session logout mutation | Logout clears the session cookie; no password flow or bypass is introduced. |

## Interface decisions

The route will be `/account`. It will use the existing DropZone navigation shell, not the generic template sidebar, so it remains visually consistent with the public platform and leaves Captain, Organizer, Tournament, Scrim, Results, and Operations as dedicated task panels. A small account entry will be visible in the top account controls. Signed-out visitors receive a clear sign-in gate, while authenticated users receive account cards, activity indicators, and direct next-step links.
