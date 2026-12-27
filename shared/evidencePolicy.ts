export function shouldBlockDuplicateEvidence(hasExistingHash: boolean) {
  return hasExistingHash;
}

export function canReviewPlayerEvidence(role: "admin" | "user" | null | undefined) {
  return role === "admin";
}

export function canEvidenceEnterRanking(legacyStatus: "Claimed" | "Verified" | "Recovery Pending" | "Revoked" | null | undefined, evidenceStatus: "Pending" | "Parsed" | "Needs Review" | "Accepted" | "Rejected" | "Duplicate") {
  return evidenceStatus === "Accepted" && (legacyStatus === "Claimed" || legacyStatus === "Verified");
}
