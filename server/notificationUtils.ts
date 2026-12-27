import { desc, eq } from "drizzle-orm";
import { platformNotifications } from "../drizzle/schema";
import { getDb } from "./db";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;
export type NotificationKind = "Squad Invite" | "Organization Invite" | "Registration" | "Check-in" | "Room" | "Result" | "Dispute" | "Tryout" | "System";

export async function createNotification(db: Database, notification: { userId: number; type: NotificationKind; title: string; body: string; href?: string }) {
  await db.insert(platformNotifications).values(notification);
}

export async function getNotificationsForUser(db: Database, userId: number, limit = 50) {
  return db.select().from(platformNotifications).where(eq(platformNotifications.userId, userId)).orderBy(desc(platformNotifications.createdAt)).limit(limit);
}
