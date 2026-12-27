import crypto from "crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { playerLegacies, playerProfiles, screenshotEvidence } from "../../drizzle/schema";
import { calculateEvidenceRankings } from "../../shared/playerRanking";
import { canReviewPlayerEvidence, shouldBlockDuplicateEvidence } from "../../shared/evidencePolicy";
import { getDb } from "../db";
import { storagePut } from "../storage";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";

const evidenceStatus = z.enum(["Pending", "Parsed", "Needs Review", "Accepted", "Rejected", "Duplicate"]);
const evidenceInput = z.object({
  fileName: z.string().min(1).max(160),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  base64: z.string().min(20).max(7_000_000),
  evidenceType: z.enum(["Match Result", "Scoreboard", "Profile Stats", "Other"]).default("Match Result"),
  matchLabel: z.string().max(180).optional(),
  kills: z.number().int().min(0).max(100).default(0),
  damage: z.number().int().min(0).max(500000).default(0),
  assists: z.number().int().min(0).max(100).default(0),
  placement: z.number().int().min(1).max(100).optional(),
  survivalSeconds: z.number().int().min(0).max(7200).default(0),
  extractionRawText: z.string().max(12000).optional(),
});

async function currentPlayer(userId: number) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  const player = await db.select().from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1);
  if (!player[0]) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Create a player profile before submitting evidence." });
  return { db, player: player[0] };
}

export const playerEvidenceRouter = router({
  legacyStatus: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    const player = (await db.select().from(playerProfiles).where(eq(playerProfiles.userId, ctx.user.id)).limit(1))[0];
    if (!player) return { player: null, legacy: null, facebookConnectUrl: "/api/facebook/login" };
    const legacy = await db.select({ status: playerLegacies.status, claimedAt: playerLegacies.claimedAt, verifiedAt: playerLegacies.verifiedAt, exceptionReason: playerLegacies.exceptionReason }).from(playerLegacies).where(eq(playerLegacies.playerId, player.id)).limit(1);
    return { player: { id: player.id, displayName: player.displayName, pubgUid: player.pubgUid }, legacy: legacy[0] ?? null, facebookConnectUrl: "/api/facebook/login" };
  }),

  requestLegacyRecovery: protectedProcedure.input(z.object({ reason: z.string().min(12).max(2000) })).mutation(async ({ ctx, input }) => {
    const { db, player } = await currentPlayer(ctx.user.id);
    const legacy = await db.select({ id: playerLegacies.id }).from(playerLegacies).where(eq(playerLegacies.playerId, player.id)).limit(1);
    if (!legacy[0]) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Claim a Facebook-linked player legacy before requesting recovery." });
    await db.update(playerLegacies).set({ status: "Recovery Pending", exceptionReason: input.reason, reviewedByUserId: null, reviewedAt: null }).where(eq(playerLegacies.id, legacy[0].id));
    return { success: true as const };
  }),

  legacyRecoveryQueue: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can review legacy exceptions." });
    const db = await getDb();
    if (!db) return [];
    return db.select({ legacyId: playerLegacies.id, playerId: playerProfiles.id, playerName: playerProfiles.displayName, reason: playerLegacies.exceptionReason, claimedAt: playerLegacies.claimedAt }).from(playerLegacies).leftJoin(playerProfiles, eq(playerLegacies.playerId, playerProfiles.id)).where(eq(playerLegacies.status, "Recovery Pending")).orderBy(desc(playerLegacies.reviewedAt));
  }),

  decideLegacyRecovery: protectedProcedure.input(z.object({ legacyId: z.number().int().positive(), status: z.enum(["Verified", "Revoked"]), note: z.string().min(3).max(2000) })).mutation(async ({ ctx, input }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can decide legacy exceptions." });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await db.update(playerLegacies).set({ status: input.status, exceptionReason: input.note, reviewedByUserId: ctx.user.id, reviewedAt: new Date(), verifiedAt: input.status === "Verified" ? new Date() : null }).where(eq(playerLegacies.id, input.legacyId));
    return { success: true as const };
  }),

  listMine: protectedProcedure.query(async ({ ctx }) => {
    const { db, player } = await currentPlayer(ctx.user.id);
    return db.select().from(screenshotEvidence).where(eq(screenshotEvidence.playerId, player.id)).orderBy(desc(screenshotEvidence.createdAt));
  }),

  submit: protectedProcedure.input(evidenceInput).mutation(async ({ ctx, input }) => {
    const { db, player } = await currentPlayer(ctx.user.id);
    const bytes = Buffer.from(input.base64, "base64");
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Use a PNG, JPG, or WebP screenshot up to 5 MB." });
    const evidenceHash = crypto.createHash("sha256").update(bytes).digest("hex");
    const duplicate = await db.select({ id: screenshotEvidence.id }).from(screenshotEvidence).where(eq(screenshotEvidence.evidenceHash, evidenceHash)).limit(1);
    if (shouldBlockDuplicateEvidence(Boolean(duplicate[0]))) throw new TRPCError({ code: "CONFLICT", message: "This exact screenshot has already been submitted and cannot be counted twice." });
    const extension = input.contentType === "image/png" ? "png" : input.contentType === "image/webp" ? "webp" : "jpg";
    const uploaded = await storagePut(`evidence/player-${player.id}/${Date.now()}-${input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}.${extension}`, bytes, input.contentType);
    await db.insert(screenshotEvidence).values({ playerId: player.id, uploadedByUserId: ctx.user.id, evidenceType: input.evidenceType, matchLabel: input.matchLabel || null, storageKey: uploaded.key, screenshotUrl: uploaded.url, evidenceHash, extractionStatus: "Needs Review", extractionConfidence: input.extractionRawText ? "60.00" : "0.00", extractedKills: input.kills, extractedDamage: input.damage, extractedAssists: input.assists, extractedPlacement: input.placement ?? null, extractedSurvivalSeconds: input.survivalSeconds, extractionRawText: input.extractionRawText || null, extractedFields: { source: input.extractionRawText ? "local-ocr-plus-player-confirmation" : "player-confirmed-manual-entry" } });
    return { success: true as const, message: "Evidence received. It will affect rankings only after review accepts it." };
  }),

  reviewQueue: protectedProcedure.query(async ({ ctx }) => {
    if (!canReviewPlayerEvidence(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can review player evidence." });
    return dbEvidenceQueue();
  }),

  review: protectedProcedure.input(z.object({ evidenceId: z.number().int().positive(), status: z.enum(["Accepted", "Rejected", "Duplicate"]), note: z.string().min(3).max(2000) })).mutation(async ({ ctx, input }) => {
    if (!canReviewPlayerEvidence(ctx.user.role)) throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can review player evidence." });
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
    await db.update(screenshotEvidence).set({ extractionStatus: input.status, reviewNote: input.note, reviewedByUserId: ctx.user.id, reviewedAt: new Date() }).where(eq(screenshotEvidence.id, input.evidenceId));
    return { success: true as const };
  }),

  rankings: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const accepted = await db.select({ playerId: screenshotEvidence.playerId, playerName: playerProfiles.displayName, status: screenshotEvidence.extractionStatus, kills: screenshotEvidence.extractedKills, damage: screenshotEvidence.extractedDamage, assists: screenshotEvidence.extractedAssists, placement: screenshotEvidence.extractedPlacement, survivalSeconds: screenshotEvidence.extractedSurvivalSeconds }).from(screenshotEvidence).leftJoin(playerProfiles, eq(screenshotEvidence.playerId, playerProfiles.id)).leftJoin(playerLegacies, eq(screenshotEvidence.playerId, playerLegacies.playerId)).where(and(eq(screenshotEvidence.extractionStatus, "Accepted"), inArray(playerLegacies.status, ["Claimed", "Verified"])));
    return calculateEvidenceRankings(accepted.map(row => ({ playerId: row.playerId, playerName: row.playerName ?? "Unknown player", status: row.status, kills: row.kills, damage: row.damage, assists: row.assists, placement: row.placement, survivalSeconds: row.survivalSeconds })));
  }),
});

async function dbEvidenceQueue() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({ id: screenshotEvidence.id, screenshotUrl: screenshotEvidence.screenshotUrl, evidenceType: screenshotEvidence.evidenceType, matchLabel: screenshotEvidence.matchLabel, status: screenshotEvidence.extractionStatus, confidence: screenshotEvidence.extractionConfidence, kills: screenshotEvidence.extractedKills, damage: screenshotEvidence.extractedDamage, assists: screenshotEvidence.extractedAssists, placement: screenshotEvidence.extractedPlacement, rawText: screenshotEvidence.extractionRawText, createdAt: screenshotEvidence.createdAt, playerName: playerProfiles.displayName, playerId: playerProfiles.id }).from(screenshotEvidence).leftJoin(playerProfiles, eq(screenshotEvidence.playerId, playerProfiles.id)).where(inArray(screenshotEvidence.extractionStatus, ["Pending", "Parsed", "Needs Review"])).orderBy(desc(screenshotEvidence.createdAt));
  return rows;
}
