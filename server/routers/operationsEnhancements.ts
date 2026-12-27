import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eventTemplates, matchTeamResults, moderationReports, operationalAuditLogs, organizationAccess, organizations, playerProfiles, screenshotEvidence, squads, tournaments, tryouts, users } from "../../drizzle/schema";
import { OFFICIAL_STYLE_PLACEMENT_POINTS } from "../../shared/competition";
import { getDb } from "../db";
import { enforceMutationRateLimit, writeOperationalAudit } from "../operationalUtils";
import { protectedProcedure, router } from "../_core/trpc";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;

const templateDefaults = z.object({
  organizationId: z.number().int().positive(),
  name: z.string().trim().min(3).max(120),
  format: z.enum(["Scrim", "Community Cup", "League", "University", "District", "Qualifier"]),
  maxSquads: z.number().int().min(2).max(128).default(16),
  mapRotation: z.array(z.string().trim().min(2).max(80)).min(1).max(8),
  killPointValue: z.number().min(0).max(20).default(1),
  compensationPointValue: z.number().min(0).max(20).default(0),
  eligibilityRules: z.string().trim().max(4000).optional(),
  evidencePolicy: z.string().trim().max(4000).optional(),
});

const reportInput = z.object({
  subjectType: z.enum(["Player", "Squad", "Tournament", "Tryout", "Result", "Evidence"]),
  subjectId: z.number().int().positive(),
  category: z.enum(["Evidence", "Roster", "Conduct", "Technical", "Other"]),
  reason: z.string().trim().min(20).max(2000),
});

async function requireOrganizationTemplateOwner(db: Database, organizationId: number, userId: number, role: "user" | "admin") {
  if (role === "admin") return;
  const owner = (await db.select({ id: organizations.id }).from(organizations).where(and(eq(organizations.id, organizationId), eq(organizations.ownerUserId, userId))).limit(1))[0];
  if (!owner) throw new TRPCError({ code: "FORBIDDEN", message: "Only the organization owner can manage event templates." });
}

async function requireOrganizationAuditAccess(db: Database, organizationId: number, userId: number, role: "user" | "admin") {
  if (role === "admin") return;
  const organization = (await db.select({ ownerUserId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, organizationId)).limit(1))[0];
  if (!organization) throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found." });
  if (organization.ownerUserId === userId) return;
  const access = (await db.select({ accessRole: organizationAccess.accessRole }).from(organizationAccess).where(and(eq(organizationAccess.organizationId, organizationId), eq(organizationAccess.userId, userId))).limit(1))[0];
  if (!access || !["Organizer", "Referee", "Admin"].includes(access.accessRole)) throw new TRPCError({ code: "FORBIDDEN", message: "Your organization role does not permit audit access." });
}

async function validateReportSubject(db: Database, subjectType: z.infer<typeof reportInput>["subjectType"], subjectId: number, reporterUserId: number) {
  if (subjectType === "Player") return Boolean((await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.id, subjectId)).limit(1))[0]);
  if (subjectType === "Squad") return Boolean((await db.select({ id: squads.id }).from(squads).where(and(eq(squads.id, subjectId), eq(squads.isActive, true))).limit(1))[0]);
  if (subjectType === "Tournament") return Boolean((await db.select({ id: tournaments.id }).from(tournaments).where(and(eq(tournaments.id, subjectId), ne(tournaments.status, "Draft"))).limit(1))[0]);
  if (subjectType === "Tryout") return Boolean((await db.select({ id: tryouts.id }).from(tryouts).where(and(eq(tryouts.id, subjectId), eq(tryouts.isOpen, true))).limit(1))[0]);
  if (subjectType === "Result") return Boolean((await db.select({ id: matchTeamResults.id }).from(matchTeamResults).where(eq(matchTeamResults.id, subjectId)).limit(1))[0]);
  return Boolean((await db.select({ id: screenshotEvidence.id }).from(screenshotEvidence).where(and(eq(screenshotEvidence.id, subjectId), eq(screenshotEvidence.uploadedByUserId, reporterUserId))).limit(1))[0]);
}

export const operationsEnhancementsRouter = router({
  templates: router({
    list: protectedProcedure.input(z.object({ organizationId: z.number().int().positive() })).query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      await requireOrganizationAuditAccess(db, input.organizationId, ctx.user.id, ctx.user.role);
      return db.select().from(eventTemplates).where(eq(eventTemplates.organizationId, input.organizationId)).orderBy(desc(eventTemplates.updatedAt));
    }),
    create: protectedProcedure.input(templateDefaults).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await enforceMutationRateLimit(db, ctx.user.id, "event-template", 8);
      await requireOrganizationTemplateOwner(db, input.organizationId, ctx.user.id, ctx.user.role);
      const values = { ...input, createdByUserId: ctx.user.id, placementPoints: { ...OFFICIAL_STYLE_PLACEMENT_POINTS }, killPointValue: input.killPointValue.toFixed(2), compensationPointValue: input.compensationPointValue.toFixed(2), eligibilityRules: input.eligibilityRules || null, evidencePolicy: input.evidencePolicy || null };
      const result = await db.insert(eventTemplates).values(values);
      const templateId = Number(result[0].insertId);
      await writeOperationalAudit(db, { organizationId: input.organizationId, actorUserId: ctx.user.id, entityType: "EventTemplate", entityId: templateId, action: "created", summary: `Created event template ${input.name}.`, details: { format: input.format, maxSquads: input.maxSquads } });
      return { success: true as const, templateId };
    }),
    createFromTemplate: protectedProcedure.input(z.object({ templateId: z.number().int().positive(), title: z.string().trim().min(4).max(180), slug: z.string().trim().min(4).max(200).regex(/^[a-z0-9-]+$/), rosterLockAt: z.coerce.date().optional() })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await enforceMutationRateLimit(db, ctx.user.id, "template-event-create", 6);
      const template = (await db.select().from(eventTemplates).where(eq(eventTemplates.id, input.templateId)).limit(1))[0];
      if (!template) throw new TRPCError({ code: "NOT_FOUND", message: "Event template not found." });
      await requireOrganizationTemplateOwner(db, template.organizationId, ctx.user.id, ctx.user.role);
      const result = await db.insert(tournaments).values({ organizationId: template.organizationId, createdByUserId: ctx.user.id, title: input.title, slug: input.slug, format: template.format, maxSquads: template.maxSquads, rosterLockAt: input.rosterLockAt, mapRotation: template.mapRotation, placementPoints: template.placementPoints, killPointValue: template.killPointValue, compensationPointValue: template.compensationPointValue, eligibilityRules: template.eligibilityRules, evidencePolicy: template.evidencePolicy });
      const tournamentId = Number(result[0].insertId);
      await writeOperationalAudit(db, { organizationId: template.organizationId, actorUserId: ctx.user.id, entityType: "Tournament", entityId: tournamentId, action: "created-from-template", summary: `Created Draft event ${input.title} from template ${template.name}.`, details: { templateId: template.id } });
      return { success: true as const, tournamentId };
    }),
  }),
  audit: router({
    list: protectedProcedure.input(z.object({ organizationId: z.number().int().positive(), limit: z.number().int().min(1).max(100).default(30) })).query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      await requireOrganizationAuditAccess(db, input.organizationId, ctx.user.id, ctx.user.role);
      return db.select({ id: operationalAuditLogs.id, entityType: operationalAuditLogs.entityType, entityId: operationalAuditLogs.entityId, action: operationalAuditLogs.action, summary: operationalAuditLogs.summary, createdAt: operationalAuditLogs.createdAt, actorName: users.name }).from(operationalAuditLogs).leftJoin(users, eq(operationalAuditLogs.actorUserId, users.id)).where(eq(operationalAuditLogs.organizationId, input.organizationId)).orderBy(desc(operationalAuditLogs.createdAt)).limit(input.limit);
    }),
  }),
  moderation: router({
    submit: protectedProcedure.input(reportInput).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      await enforceMutationRateLimit(db, ctx.user.id, "moderation-report", 4, 300_000);
      if (!await validateReportSubject(db, input.subjectType, input.subjectId, ctx.user.id)) throw new TRPCError({ code: "NOT_FOUND", message: "This report target is unavailable." });
      const result = await db.insert(moderationReports).values({ reporterUserId: ctx.user.id, ...input });
      const reportId = Number(result[0].insertId);
      await writeOperationalAudit(db, { actorUserId: ctx.user.id, entityType: "ModerationReport", entityId: reportId, action: "submitted", summary: `Submitted a private ${input.category.toLowerCase()} report.`, details: { subjectType: input.subjectType, subjectId: input.subjectId } });
      return { success: true as const, reportId };
    }),
    mine: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: moderationReports.id, subjectType: moderationReports.subjectType, subjectId: moderationReports.subjectId, category: moderationReports.category, status: moderationReports.status, reviewerNote: moderationReports.reviewerNote, createdAt: moderationReports.createdAt, updatedAt: moderationReports.updatedAt }).from(moderationReports).where(eq(moderationReports.reporterUserId, ctx.user.id)).orderBy(desc(moderationReports.updatedAt));
    }),
    queue: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can review moderation reports." });
      const db = await getDb();
      if (!db) return [];
      return db.select({ id: moderationReports.id, subjectType: moderationReports.subjectType, subjectId: moderationReports.subjectId, category: moderationReports.category, reason: moderationReports.reason, status: moderationReports.status, reporterName: playerProfiles.displayName, createdAt: moderationReports.createdAt }).from(moderationReports).leftJoin(playerProfiles, eq(moderationReports.reporterUserId, playerProfiles.userId)).orderBy(desc(moderationReports.updatedAt)).limit(100);
    }),
    review: protectedProcedure.input(z.object({ reportId: z.number().int().positive(), status: z.enum(["Under Review", "Resolved", "Dismissed"]), note: z.string().trim().min(3).max(2000) })).mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Only platform administrators can review moderation reports." });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const report = (await db.select({ id: moderationReports.id }).from(moderationReports).where(eq(moderationReports.id, input.reportId)).limit(1))[0];
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Moderation report not found." });
      const resolvedAt = input.status === "Resolved" || input.status === "Dismissed" ? new Date() : null;
      await db.update(moderationReports).set({ status: input.status, reviewerUserId: ctx.user.id, reviewerNote: input.note, resolvedAt }).where(eq(moderationReports.id, input.reportId));
      await writeOperationalAudit(db, { actorUserId: ctx.user.id, entityType: "ModerationReport", entityId: input.reportId, action: `reviewed-${input.status.toLowerCase()}`, summary: `A moderation report was marked ${input.status.toLowerCase()}.`, details: {} });
      return { success: true as const };
    }),
  }),
});
