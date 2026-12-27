import { RESULT_STATUS_LABELS } from "./competition";

export type ResultStatus = (typeof RESULT_STATUS_LABELS)[number];

const transitions: Record<ResultStatus, ResultStatus[]> = {
  Submitted: ["Under Review", "Contested"],
  "Under Review": ["Verified", "Contested"],
  Verified: ["Contested"],
  Contested: ["Under Review", "Verified"],
};

export function canTransitionResultStatus(from: ResultStatus, to: ResultStatus) {
  return transitions[from].includes(to);
}

export function hasMinimumEventConfiguration(input: {
  title: string;
  maps: string[];
  evidencePolicy?: string;
  eligibilityRules?: string;
}) {
  return Boolean(input.title.trim() && input.maps.filter(Boolean).length > 0 && input.evidencePolicy?.trim() && input.eligibilityRules?.trim());
}

export function canManageOrganization(ownerUserId: number, actorUserId: number, accessRole?: "Player" | "Captain" | "Organizer" | "Referee" | "Admin") {
  return ownerUserId === actorUserId || accessRole === "Organizer" || accessRole === "Admin";
}
