import { describe, expect, it } from "vitest";
import { createBackendDiagnosticFixtures } from "../shared/backendDiagnosticFixtures";
import { calculateTournamentMatchScore, calculateTournamentStandings, canAccessProtectedRoom, canCaptainOpenAssignedRoom, canCaptainSubmitApprovedResult, canPlayerJoinSquad, isAuthorizedSquadCaptainForResult, normalizePlacementPoints, registrationConsumesCapacity } from "../shared/tournamentOperations";
import { decryptRoomCredential, encryptRoomCredential } from "./roomCredentials";
import { appRouter } from "./routers";
import { tournamentOpsRouter } from "./routers/tournamentOps";

describe("tournament backend operations", () => {
  it("uses the event-specific placement and kill configuration for calculated results", () => {
    const score = calculateTournamentMatchScore({ placementPoints: { "1": 10, "2": 6 }, killPointValue: 2 }, { placement: 1, eliminations: 4 });
    expect(score).toBe(18);
    expect(normalizePlacementPoints({ "1": 10 })[1]).toBe(10);
  });

  it("builds live provisional and verified standings with deterministic tie-break order", () => {
    const rows = [
      { squadId: 1, squadName: "Alpha", matchNumber: 1, placement: 2, eliminations: 7, totalPoints: 19, resultStatus: "Verified" as const },
      { squadId: 2, squadName: "Bravo", matchNumber: 1, placement: 1, eliminations: 6, totalPoints: 19, resultStatus: "Verified" as const },
      { squadId: 3, squadName: "Charlie", matchNumber: 1, placement: 3, eliminations: 9, totalPoints: 19, resultStatus: "Contested" as const },
    ];
    expect(calculateTournamentStandings(rows, "provisional").map((row) => row.squadName)).toEqual(["Alpha", "Bravo"]);
    expect(calculateTournamentStandings(rows, "verified").map((row) => row.squadName)).toEqual(["Alpha", "Bravo"]);
  });

  it("limits protected rooms to approved registrations and encrypts room credentials at rest", () => {
    expect(canAccessProtectedRoom("Approved")).toBe(true);
    expect(canAccessProtectedRoom("Pending")).toBe(false);
    expect(registrationConsumesCapacity("Rejected")).toBe(false);
    const encrypted = encryptRoomCredential("BD-ROOM-77", "test-only-secret-that-is-long-enough");
    expect(encrypted).not.toContain("BD-ROOM-77");
    expect(decryptRoomCredential(encrypted, "test-only-secret-that-is-long-enough")).toBe("BD-ROOM-77");
  });

  it("allows only one active squad membership while permitting the matching squad context", () => {
    expect(canPlayerJoinSquad([])).toBe(true);
    expect(canPlayerJoinSquad([7])).toBe(false);
    expect(canPlayerJoinSquad([7], 7)).toBe(true);
    expect(canPlayerJoinSquad([7], 8)).toBe(false);
  });

  it("allows a captain to contest only their squad result while non-captain players remain restricted", () => {
    expect(isAuthorizedSquadCaptainForResult({ playerId: 7, captainPlayerId: 7 })).toBe(true);
    expect(isAuthorizedSquadCaptainForResult({ playerId: 8, captainPlayerId: 7, membershipRole: "Captain" })).toBe(true);
    expect(isAuthorizedSquadCaptainForResult({ playerId: 9, captainPlayerId: 7, membershipRole: "Player" })).toBe(false);
  });

  it("models the isolated captain path from player profile through approved registration, room release, and score submission", () => {
    const captain = { playerId: 51, captainPlayerId: 51, membershipRole: "Captain" as const };
    const captainAuthority = isAuthorizedSquadCaptainForResult(captain);
    const registration = "Approved" as const;
    const roomCredentialsReleased = true;
    const assignedLobbyMatches = true;
    expect(captainAuthority).toBe(true);
    expect(canAccessProtectedRoom(registration)).toBe(true);
    expect(canCaptainOpenAssignedRoom({ isCaptain: captainAuthority, registrationStatus: registration, assignedLobby: "ALPHA", matchLobby: "ALPHA", credentialsReleased: roomCredentialsReleased })).toBe(true);
    expect(canCaptainSubmitApprovedResult({ isCaptain: captainAuthority, registrationStatus: registration })).toBe(true);
    expect(canCaptainOpenAssignedRoom({ isCaptain: captainAuthority, registrationStatus: registration, assignedLobby: "ALPHA", matchLobby: "BRAVO", credentialsReleased: roomCredentialsReleased })).toBe(false);
    expect(canCaptainSubmitApprovedResult({ isCaptain: captainAuthority, registrationStatus: "Pending" })).toBe(false);
  });

  it("creates an isolated diagnostic fixture with eight approved squads, two tournaments, and a filled table", () => {
    const fixture = createBackendDiagnosticFixtures();
    expect(fixture.mode).toBe("isolated-test-fixture");
    expect(fixture.squads).toHaveLength(8);
    expect(fixture.rosterMembers).toHaveLength(32);
    expect(fixture.rosterMembers.filter((member) => member.squadId === 1)).toHaveLength(4);
    expect(fixture.rosterMembers[0]).toMatchObject({ ign: "DV-IGL", pubgUid: "QA-1-01", membershipStatus: "Active" });
    expect(fixture.tournaments).toHaveLength(2);
    expect(fixture.registrations).toHaveLength(8);
    expect(fixture.standings).toHaveLength(8);
    expect(fixture.standings[0].rank).toBe(1);
  });

  it("registers the secured squad, registration, room, standings, and diagnostic procedures", () => {
    const procedures = Object.keys((appRouter as unknown as { _def: { procedures: Record<string, unknown> } })._def.procedures)
      .filter((path) => path.startsWith("tournamentOps."))
      .map((path) => path.replace("tournamentOps.", ""))
      .sort();
    expect(procedures).toEqual([
      "captainWorkspace",
      "checkIn",
      "checkInBoard",
      "createCaptainSquad",
      "diagnostic",
      "findPlayerByPubgUid",
      "inviteSquadMember",
      "registerSquad",
      "respondToSquadInvite",
      "reviewRegistration",
      "roomCredentials",
      "setCheckInStatus",
      "standings",
      "updateRoomCredentials",
    ]);
  });

  it("rejects a normal authenticated user from the administrator-only diagnostic endpoint", async () => {
    const caller = tournamentOpsRouter.createCaller({
      user: { id: 99, openId: "qa-user", name: "QA User", email: "qa@example.test", loginMethod: "password", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
      req: {} as never,
      res: {} as never,
    });
    await expect(caller.diagnostic()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
