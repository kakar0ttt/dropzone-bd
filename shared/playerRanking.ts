export type ScreenshotRankingEvidence = {
  playerId: number;
  playerName: string;
  status: "Pending" | "Parsed" | "Needs Review" | "Accepted" | "Rejected" | "Duplicate";
  kills: number;
  damage: number;
  assists: number;
  placement: number | null;
  survivalSeconds: number;
};

export type PlayerEvidenceRanking = {
  playerId: number;
  playerName: string;
  score: number;
  acceptedScreenshots: number;
  kills: number;
  damage: number;
  assists: number;
  averagePlacement: number | null;
  rank: number;
};

export function screenshotContribution(evidence: ScreenshotRankingEvidence) {
  const placementBonus = evidence.placement === null ? 0 : Math.max(0, 11 - Math.min(evidence.placement, 11)) * 0.5;
  return evidence.kills + evidence.assists * 0.6 + evidence.damage / 1000 * 0.25 + placementBonus + Math.min(evidence.survivalSeconds / 600, 1.5);
}

export function calculateEvidenceRankings(evidence: ScreenshotRankingEvidence[]) {
  const accepted = evidence.filter(item => item.status === "Accepted");
  const aggregate = new Map<number, Omit<PlayerEvidenceRanking, "rank" | "averagePlacement"> & { placementTotal: number; placementCount: number }>();
  accepted.forEach(item => {
    const current = aggregate.get(item.playerId) ?? { playerId: item.playerId, playerName: item.playerName, score: 0, acceptedScreenshots: 0, kills: 0, damage: 0, assists: 0, placementTotal: 0, placementCount: 0 };
    current.score += screenshotContribution(item);
    current.acceptedScreenshots += 1;
    current.kills += item.kills;
    current.damage += item.damage;
    current.assists += item.assists;
    if (item.placement !== null) { current.placementTotal += item.placement; current.placementCount += 1; }
    aggregate.set(item.playerId, current);
  });
  return Array.from(aggregate.values())
    .map(({ placementTotal, placementCount, ...entry }) => ({ ...entry, score: Number(entry.score.toFixed(2)), averagePlacement: placementCount ? Number((placementTotal / placementCount).toFixed(2)) : null }))
    .sort((a, b) => b.score - a.score || b.kills - a.kills || b.acceptedScreenshots - a.acceptedScreenshots || a.playerName.localeCompare(b.playerName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}
