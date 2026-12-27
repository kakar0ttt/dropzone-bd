import { and, desc, eq, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { organizationAccess, organizations, platformNotifications, users } from "../../drizzle/schema";
import { getDb } from "../db";
import { createNotification, getNotificationsForUser } from "../notificationUtils";
import { enforceMutationRateLimit, writeOperationalAudit } from "../operationalUtils";
import { protectedProcedure, router } from "../_core/trpc";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;

async function requireOrganizationNotificationAccess(db: Database, organizationId: number, userId: number, role: "user" | "admin") {
  if (role === "admin") return;
  const organization = (await db.select({ ownerUserId: organizations.ownerUserId }).from(organizations).where(eq(organizations.id, organizationId)).limit(1))[0];
  if (!organization) throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found." });
  if (organization.ownerUserId === userId) return;
  const access = (await db.select({ accessRole: organizationAccess.accessRole }).from(organizationAccess).where(and(eq(organizationAccess.organizationId, organizationId), eq(organizationAccess.userId, userId))).limit(1))[0];
  if (!access || !["Organizer", "Admin"].includes(access.accessRole)) throw new TRPCError({ code: "FORBIDDEN", message: "Only organization owners, organizers, or administrators can send custom notifications." });
}

async function getOrganizationRecipients(db: Database, organizationId: number) {
  const organization = (await db.select({ ownerUserId: organizations.ownerUserId, ownerName: users.name }).from(organizations).innerJoin(users, eq(organizations.ownerUserId, users.id)).where(eq(organizations.id, organizationId)).limit(1))[0];
  if (!organization) return [];
  const staff = await db.select({ id: users.id, name: users.name, role: organizationAccess.accessRole }).from(organizationAccess).innerJoin(users, eq(organizationAccess.userId, users.id)).where(eq(organizationAccess.organizationId, organizationId)).orderBy(desc(users.name));
  const byId = new Map<number, { id: number; name: string; role: string }>();
  byId.set(organization.ownerUserId, { id: organization.ownerUserId, name: organization.ownerName || "Organization owner", role: "Owner" });
  staff.forEach(member => byId.set(member.id, { id: member.id, name: member.name || "Organization staff", role: member.role }));
  return Array.from(byId.values());
}

export const notificationsRouter = router({
  custom: router({
    recipients: protectedProcedure.input(z.object({ organizationId: z.number().int().positive() })).query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return [];
      await requireOrganizationNotificationAccess(db, input.organizationId, ctx.user.id, ctx.user.role);
      return getOrganizationRecipients(db, input.organizationId);
    }),
    send: protectedProcedure.input(z.object({
      organizationId: z.number().int().positive(),
      recipientUserId: z.number().int().positive(),
      title: z.string().trim().min(3).max(180),
      body: z.string().trim().min(10).max(2000),
      href: z.string().trim().max(280).regex(/^\/(?!\/)[A-Za-z0-9_/?#=&.-]*$/, "Use an internal DropZone path starting with a single /.").optional(),
    })).mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable." });
      await requireOrganizationNotificationAccess(db, input.organizationId, ctx.user.id, ctx.user.role);
      await enforceMutationRateLimit(db, ctx.user.id, "custom-organization-notification", 10, 60_000);
      const recipient = (await getOrganizationRecipients(db, input.organizationId)).find(member => member.id === input.recipientUserId);
      if (!recipient) throw new TRPCError({ code: "FORBIDDEN", message: "Choose an authorized organization member as the recipient." });
      await createNotification(db, { userId: recipient.id, type: "System", title: input.title, body: input.body, href: input.href || "/notifications" });
      await writeOperationalAudit(db, { organizationId: input.organizationId, actorUserId: ctx.user.id, entityType: "CustomNotification", entityId: null, action: "sent", summary: "Sent a custom in-app notification to an authorized organization member.", details: { recipientRole: recipient.role, hasInternalLink: Boolean(input.href) } });
      return { success: true as const, recipientName: recipient.name };
    }),
  }),
  mine: protectedProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(30) }).default({ limit: 30 })).query(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return { unreadCount: 0, notifications: [] };
    const notifications = await getNotificationsForUser(db, ctx.user.id, input.limit);
    return { unreadCount: notifications.filter((notification) => !notification.isRead).length, notifications };
  }),
  markRead: protectedProcedure.input(z.object({ notificationId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const db = await getDb();
    if (!db) return { success: false as const };
    await db.update(platformNotifications).set({ isRead: true }).where(and(eq(platformNotifications.id, input.notificationId), eq(platformNotifications.userId, ctx.user.id)));
    return { success: true as const };
  }),
  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return { success: false as const };
    const unread = await db.select({ id: platformNotifications.id }).from(platformNotifications).where(and(eq(platformNotifications.userId, ctx.user.id), eq(platformNotifications.isRead, false)));
    if (unread.length) await db.update(platformNotifications).set({ isRead: true }).where(inArray(platformNotifications.id, unread.map((notification) => notification.id)));
    return { success: true as const };
  }),
});
