import { describe, expect, it } from "vitest";
import {
  ACCESS_ROLE_LABELS,
  AVAILABILITY_LABELS,
  LEADERBOARD_CATEGORY_LABELS,
  MATCH_STATUS_LABELS,
  RESULT_STATUS_LABELS,
  ROLE_BADGE_LABELS,
  TOURNAMENT_FORMAT_LABELS,
  calculateMatchScore,
  formatSampleSizeWarning,
} from "../shared/competition";
import { canManageOrganization, canTransitionResultStatus, hasMinimumEventConfiguration } from "../shared/workflows";
import { calculateScrimStandings, initialPaymentStatus } from "../shared/scrims";
import { calculateEvidenceRankings } from "../shared/playerRanking";
import { canEvidenceEnterRanking, canReviewPlayerEvidence, shouldBlockDuplicateEvidence } from "../shared/evidencePolicy";

describe("competition vocabulary", () => {
  it("keeps the exact public status, role, category, and access labels", () => {
    expect(MATCH_STATUS_LABELS).toEqual(["Scheduled", "Check-in Open", "Results Submitted", "Verified"]);
    expect(RESULT_STATUS_LABELS).toEqual(["Submitted", "Under Review", "Verified", "Contested"]);
    expect(ROLE_BADGE_LABELS).toEqual(["IGL", "Slayer", "Support", "Scout", "Flex"]);
    expect(AVAILABILITY_LABELS).toEqual(["Free Agent", "Signed", "Inactive"]);
    expect(TOURNAMENT_FORMAT_LABELS).toEqual(["Scrim", "Community Cup", "League", "University", "District", "Qualifier"]);
    expect(LEADERBOARD_CATEGORY_LABELS).toEqual(["Overall", "Slayer", "Support", "IGL", "Clutch", "Rookie"]);
    expect(ACCESS_ROLE_LABELS).toEqual(["Player", "Captain", "Organizer", "Referee", "Admin"]);
  });
});

describe("competition scoring", () => {
  it("calculates placement, elimination, compensation, and penalty points", () => {
    expect(calculateMatchScore({ placement: 1, eliminations: 9 })).toBe(24);
    expect(calculateMatchScore({ placement: 5, eliminations: 4, compensationPoints: 2, penaltyPoints: 1 })).toBe(11);
  });

  it("provides a visible sample-size warning for every rating", () => {
    expect(formatSampleSizeWarning(1)).toBe("Rating based on 1 verified match.");
    expect(formatSampleSizeWarning(24)).toBe("Rating based on 24 verified matches.");
  });
});

describe("event workflow utilities", () => {
  it("allows only the documented result-status workflow", () => {
    expect(canTransitionResultStatus("Submitted", "Under Review")).toBe(true);
    expect(canTransitionResultStatus("Under Review", "Verified")).toBe(true);
    expect(canTransitionResultStatus("Verified", "Submitted")).toBe(false);
  });

  it("requires maps, evidence, and eligibility information before an event can be published", () => {
    expect(hasMinimumEventConfiguration({ title: "Dhaka Scrim", maps: ["Erangel"], evidencePolicy: "End screen within 15 minutes", eligibilityRules: "Bangladesh squads" })).toBe(true);
    expect(hasMinimumEventConfiguration({ title: "Dhaka Scrim", maps: [], evidencePolicy: "End screen", eligibilityRules: "Bangladesh squads" })).toBe(false);
  });

  it("allows an owner, Organizer, or Admin to manage an organization", () => {
    expect(canManageOrganization(7, 7, "Player")).toBe(true);
    expect(canManageOrganization(7, 9, "Organizer")).toBe(true);
    expect(canManageOrganization(7, 9, "Admin")).toBe(true);
    expect(canManageOrganization(7, 9, "Referee")).toBe(false);
  });
});

describe("scrim workflow utilities", () => {
  const results = [
    { squadId: 1, squadName: "Alpha", matchNumber: 1, placement: 1, eliminations: 7, totalPoints: 17, resultStatus: "Verified" as const },
    { squadId: 2, squadName: "Bravo", matchNumber: 1, placement: 2, eliminations: 9, totalPoints: 15, resultStatus: "Submitted" as const },
    { squadId: 1, squadName: "Alpha", matchNumber: 2, placement: 3, eliminations: 4, totalPoints: 9, resultStatus: "Contested" as const },
  ];

  it("excludes contested entries from provisional tables and non-verified entries from official tables", () => {
    expect(calculateScrimStandings(results, "provisional").map(row => [row.squadName, row.totalPoints])).toEqual([["Alpha", 17], ["Bravo", 15]]);
    expect(calculateScrimStandings(results, "verified").map(row => [row.squadName, row.totalPoints])).toEqual([["Alpha", 17]]);
  });

  it("sets tier-appropriate payment states", () => {
    expect(initialPaymentStatus("Free Scrim")).toBe("Not Required");
    expect(initialPaymentStatus("Paid Scrim")).toBe("Pending Payment");
  });
});

describe("screenshot evidence rankings", () => {
  it("counts only Accepted evidence and reports accepted screenshot sample sizes", () => {
    const rankings = calculateEvidenceRankings([
      { playerId: 1, playerName: "Alpha", status: "Accepted", kills: 8, damage: 2100, assists: 2, placement: 1, survivalSeconds: 900 },
      { playerId: 1, playerName: "Alpha", status: "Rejected", kills: 50, damage: 20000, assists: 10, placement: 1, survivalSeconds: 900 },
      { playerId: 2, playerName: "Bravo", status: "Accepted", kills: 5, damage: 1200, assists: 3, placement: 3, survivalSeconds: 700 },
      { playerId: 2, playerName: "Bravo", status: "Duplicate", kills: 9, damage: 4000, assists: 6, placement: 1, survivalSeconds: 900 },
    ]);
    expect(rankings).toHaveLength(2);
    expect(rankings[0]).toMatchObject({ playerName: "Alpha", acceptedScreenshots: 1, kills: 8, rank: 1 });
    expect(rankings[1]).toMatchObject({ playerName: "Bravo", acceptedScreenshots: 1, kills: 5, rank: 2 });
  });

  it("blocks duplicate evidence, restricts review authority, and pauses Recovery Pending legacies", () => {
    expect(shouldBlockDuplicateEvidence(true)).toBe(true);
    expect(shouldBlockDuplicateEvidence(false)).toBe(false);
    expect(canReviewPlayerEvidence("admin")).toBe(true);
    expect(canReviewPlayerEvidence("user")).toBe(false);
    expect(canEvidenceEnterRanking("Claimed", "Accepted")).toBe(true);
    expect(canEvidenceEnterRanking("Verified", "Accepted")).toBe(true);
    expect(canEvidenceEnterRanking("Recovery Pending", "Accepted")).toBe(false);
    expect(canEvidenceEnterRanking("Claimed", "Duplicate")).toBe(false);
  });
});
