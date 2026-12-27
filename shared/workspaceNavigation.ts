export type WorkspaceKey = "player" | "captain" | "organizer" | "tournament" | "scrim" | "results" | "operations";

export const WORKSPACE_DESTINATIONS: Record<WorkspaceKey, { label: string; eyebrow: string; href: string; group: "COMPETE" | "ORGANIZE"; description: string; action: string }> = {
  player: { label: "Player profile", eyebrow: "PLAYER SETUP", href: "/dashboard/player", group: "COMPETE", description: "Create your PUBG Mobile identity, UID, role, district, and availability record.", action: "CREATE PLAYER PROFILE" },
  captain: { label: "Captain workspace", eyebrow: "SQUAD COMMAND", href: "/captain", group: "COMPETE", description: "Lead one squad: invite roster members, register for events, and submit scores for review.", action: "LEAD MY SQUAD" },
  organizer: { label: "Organizer profile", eyebrow: "ORGANIZATION SETUP", href: "/dashboard/organizer", group: "ORGANIZE", description: "Establish the organization that owns event rules, staff access, and public records.", action: "CREATE ORGANIZER PROFILE" },
  tournament: { label: "Tournament builder", eyebrow: "TOURNAMENT SETUP", href: "/dashboard/tournament", group: "ORGANIZE", description: "Create a tournament with maps, roster lock, scoring, eligibility, and evidence rules.", action: "CREATE TOURNAMENT" },
  scrim: { label: "Scrim publisher", eyebrow: "SCRIM SETUP", href: "/scrims/publish", group: "ORGANIZE", description: "Publish a Free Scrim or Paid Scrim with capacity, timings, and entry instructions.", action: "PUBLISH SCRIM" },
  results: { label: "Match operations", eyebrow: "RESULTS DESK", href: "/dashboard/results", group: "ORGANIZE", description: "Create lobbies, submit result rows, and complete referee decisions.", action: "OPEN RESULTS DESK" },
  operations: { label: "Operations desk", eyebrow: "OPERATIONS CONTROL", href: "/operations", group: "ORGANIZE", description: "Publish tryouts, review applicants, invite event staff, and monitor squad readiness.", action: "OPEN OPERATIONS DESK" },
};

export function getWorkspaceDestination(key: WorkspaceKey) {
  return WORKSPACE_DESTINATIONS[key];
}
