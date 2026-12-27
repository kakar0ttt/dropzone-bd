import { calculateTournamentMatchScore, calculateTournamentStandings, type TournamentStandingResult } from "./tournamentOperations";

const squadNames = ["Dhaka Vipers", "Chattogram Tide", "Rajshahi Ravens", "Sylhet Orbit", "Khulna Nexus", "Barishal Forge", "Rangpur Pulse", "Mymensingh Axis"];
const kills = [13, 10, 9, 7, 6, 5, 4, 2];
const competitionRoles = ["IGL", "Slayer", "Support", "Flex"] as const;

export function createBackendDiagnosticFixtures() {
  const squads = squadNames.map((name, index) => ({ id: index + 1, name, tag: name.split(" ").map((part) => part[0]).join(""), captainUserId: 101 + index }));
  const tournaments = [
    { id: 901, title: "Diagnostic Dhaka Open", status: "Live" as const, maxSquads: 16 },
    { id: 902, title: "Diagnostic Campus Clash", status: "Registration Open" as const, maxSquads: 12 },
  ];
  const rosterMembers = squads.flatMap((squad) => competitionRoles.map((role, index) => ({
    squadId: squad.id,
    playerId: squad.id * 10 + index + 1,
    ign: `${squad.tag}-${role}`,
    pubgUid: `QA-${squad.id}-${String(index + 1).padStart(2, "0")}`,
    competitionRole: role,
    membershipStatus: "Active" as const,
  })));
  const registrations = squads.map((squad) => ({ tournamentId: tournaments[0].id, squadId: squad.id, status: "Approved" as const }));
  const results: TournamentStandingResult[] = squads.map((squad, index) => ({
    squadId: squad.id,
    squadName: squad.name,
    matchNumber: 1,
    placement: index + 1,
    eliminations: kills[index],
    totalPoints: calculateTournamentMatchScore({ killPointValue: 1 }, { placement: index + 1, eliminations: kills[index] }),
    resultStatus: "Verified" as const,
  }));
  return {
    mode: "isolated-test-fixture" as const,
    squads,
    rosterMembers,
    tournaments,
    registrations,
    results,
    standings: calculateTournamentStandings(results, "verified"),
  };
}
