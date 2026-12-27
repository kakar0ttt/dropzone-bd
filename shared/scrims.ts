import type { ResultStatus } from "./workflows";

export const SCRIM_TIER_LABELS = ["Free Scrim", "Paid Scrim"] as const;
export const SCRIM_PAYMENT_STATUS_LABELS = ["Not Required", "Pending Payment", "Payment Submitted", "Paid", "Waived", "Failed"] as const;

export type ScrimTier = (typeof SCRIM_TIER_LABELS)[number];
export type ScrimPaymentStatus = (typeof SCRIM_PAYMENT_STATUS_LABELS)[number];

export type ScrimResult = {
  squadId: number;
  squadName: string;
  matchNumber: number;
  placement: number;
  eliminations: number;
  totalPoints: number;
  resultStatus: ResultStatus;
};

export type ScrimStanding = {
  squadId: number;
  squadName: string;
  matches: number;
  wins: number;
  eliminations: number;
  totalPoints: number;
  rank: number;
};

export function calculateScrimStandings(results: ScrimResult[], mode: "provisional" | "verified") {
  const eligible = results.filter(result => mode === "verified" ? result.resultStatus === "Verified" : result.resultStatus !== "Contested");
  const aggregate = new Map<number, Omit<ScrimStanding, "rank">>();
  eligible.forEach(result => {
    const current = aggregate.get(result.squadId) ?? { squadId: result.squadId, squadName: result.squadName, matches: 0, wins: 0, eliminations: 0, totalPoints: 0 };
    current.matches += 1;
    current.wins += result.placement === 1 ? 1 : 0;
    current.eliminations += result.eliminations;
    current.totalPoints += result.totalPoints;
    aggregate.set(result.squadId, current);
  });
  return Array.from(aggregate.values())
    .sort((a, b) => b.totalPoints - a.totalPoints || b.eliminations - a.eliminations || b.wins - a.wins || a.squadName.localeCompare(b.squadName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export function initialPaymentStatus(tier: ScrimTier): ScrimPaymentStatus {
  return tier === "Free Scrim" ? "Not Required" : "Pending Payment";
}
