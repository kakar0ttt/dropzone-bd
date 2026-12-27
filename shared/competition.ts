export const MATCH_STATUS_LABELS = [
  "Scheduled",
  "Check-in Open",
  "Results Submitted",
  "Verified",
] as const;

export const RESULT_STATUS_LABELS = [
  "Submitted",
  "Under Review",
  "Verified",
  "Contested",
] as const;

export const ROLE_BADGE_LABELS = ["IGL", "Slayer", "Support", "Scout", "Flex"] as const;
export const AVAILABILITY_LABELS = ["Free Agent", "Signed", "Inactive"] as const;
export const TOURNAMENT_FORMAT_LABELS = [
  "Scrim",
  "Community Cup",
  "League",
  "University",
  "District",
  "Qualifier",
] as const;
export const LEADERBOARD_CATEGORY_LABELS = [
  "Overall",
  "Slayer",
  "Support",
  "IGL",
  "Clutch",
  "Rookie",
] as const;
export const ACCESS_ROLE_LABELS = ["Player", "Captain", "Organizer", "Referee", "Admin"] as const;

export type PlacementPoints = Record<number, number>;

export const OFFICIAL_STYLE_PLACEMENT_POINTS: PlacementPoints = {
  1: 15,
  2: 12,
  3: 10,
  4: 8,
  5: 6,
  6: 4,
  7: 2,
  8: 1,
  9: 1,
  10: 1,
  11: 1,
  12: 1,
};

export type ScoreInput = {
  placement: number;
  eliminations: number;
  compensationPoints?: number;
  penaltyPoints?: number;
  killPointValue?: number;
  placementPoints?: PlacementPoints;
};

export function calculateMatchScore({
  placement,
  eliminations,
  compensationPoints = 0,
  penaltyPoints = 0,
  killPointValue = 1,
  placementPoints = OFFICIAL_STYLE_PLACEMENT_POINTS,
}: ScoreInput) {
  const placementScore = placementPoints[placement] ?? 0;
  const eliminationScore = Math.max(0, eliminations) * Math.max(0, killPointValue);
  return placementScore + eliminationScore + compensationPoints - penaltyPoints;
}

export function formatSampleSizeWarning(sampleSize: number) {
  return `Rating based on ${sampleSize} verified match${sampleSize === 1 ? "" : "es"}.`;
}
