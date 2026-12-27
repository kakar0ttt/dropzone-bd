import { calculateMatchScore, OFFICIAL_STYLE_PLACEMENT_POINTS, type PlacementPoints } from "./competition";

export type RegistrationState = "Pending" | "Approved" | "Waitlisted" | "Rejected" | "Withdrawn";
export type TournamentResultState = "Submitted" | "Under Review" | "Verified" | "Contested";

export type TournamentScoreConfig = {
  placementPoints?: Record<string, number> | PlacementPoints;
  killPointValue?: number;
};

export type TournamentStandingResult = {
  squadId: number;
  squadName: string;
  matchNumber: number;
  placement: number;
  eliminations: number;
  totalPoints: number;
  resultStatus: TournamentResultState;
};

export function normalizePlacementPoints(points: TournamentScoreConfig["placementPoints"]): PlacementPoints {
  if (!points) return OFFICIAL_STYLE_PLACEMENT_POINTS;
  return Object.fromEntries(Object.entries(points).map(([placement, value]) => [Number(placement), Number(value)]));
}

export function calculateTournamentMatchScore(config: TournamentScoreConfig, input: {
  placement: number;
  eliminations: number;
  compensationPoints?: number;
  penaltyPoints?: number;
}) {
  return calculateMatchScore({
    ...input,
    placementPoints: normalizePlacementPoints(config.placementPoints),
    killPointValue: config.killPointValue ?? 1,
  });
}

export function registrationConsumesCapacity(status: RegistrationState) {
  return status === "Pending" || status === "Approved" || status === "Waitlisted";
}

export function canAccessProtectedRoom(status: RegistrationState) {
  return status === "Approved";
}

export function canPlayerJoinSquad(activeSquadIds: number[], targetSquadId?: number) {
  return activeSquadIds.every((squadId) => targetSquadId !== undefined && squadId === targetSquadId);
}

export function isAuthorizedSquadCaptainForResult(params: {
  playerId?: number;
  captainPlayerId?: number | null;
  membershipRole?: "Player" | "Captain" | "Organizer" | "Referee" | "Admin";
}) {
  return Boolean(params.playerId && (params.captainPlayerId === params.playerId || params.membershipRole === "Captain"));
}

export function canCaptainSubmitApprovedResult(params: { isCaptain: boolean; registrationStatus?: RegistrationState }) {
  return params.isCaptain && params.registrationStatus === "Approved";
}

export function canCaptainOpenAssignedRoom(params: { isCaptain: boolean; registrationStatus?: RegistrationState; assignedLobby?: string | null; matchLobby?: string | null; credentialsReleased: boolean }) {
  return params.isCaptain && canAccessProtectedRoom(params.registrationStatus ?? "Rejected") && params.credentialsReleased && (!params.assignedLobby || !params.matchLobby || params.assignedLobby === params.matchLobby);
}

export function calculateTournamentStandings(results: TournamentStandingResult[], visibility: "provisional" | "verified") {
  const allowed = results.filter((result) => visibility === "verified" ? result.resultStatus === "Verified" : result.resultStatus !== "Contested");
  const aggregate = new Map<number, {
    squadId: number;
    squadName: string;
    matches: number;
    eliminations: number;
    totalPoints: number;
    bestPlacement: number;
  }>();

  for (const result of allowed) {
    const current = aggregate.get(result.squadId) ?? {
      squadId: result.squadId,
      squadName: result.squadName,
      matches: 0,
      eliminations: 0,
      totalPoints: 0,
      bestPlacement: 999,
    };
    current.matches += 1;
    current.eliminations += result.eliminations;
    current.totalPoints += result.totalPoints;
    current.bestPlacement = Math.min(current.bestPlacement, result.placement);
    aggregate.set(result.squadId, current);
  }

  return Array.from(aggregate.values())
    .sort((a, b) => b.totalPoints - a.totalPoints || b.eliminations - a.eliminations || a.bestPlacement - b.bestPlacement || a.squadName.localeCompare(b.squadName))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}
