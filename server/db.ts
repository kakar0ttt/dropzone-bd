import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, SafeUser, User, users } from "../drizzle/schema";
import { isOwnerEmail } from "./_core/env";
import { normalizeEmail } from "./_core/password";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export function sanitizeUser(user: User): SafeUser {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const normalizedEmail =
      user.email !== undefined
        ? user.email
          ? normalizeEmail(user.email)
          : null
        : undefined;

    if (user.name !== undefined) {
      const normalized = user.name ?? null;
      values.name = normalized;
      updateSet.name = normalized;
    }
    if (normalizedEmail !== undefined) {
      values.email = normalizedEmail;
      updateSet.email = normalizedEmail;
    }
    if (user.passwordHash !== undefined) {
      const normalized = user.passwordHash ?? null;
      values.passwordHash = normalized;
      updateSet.passwordHash = normalized;
    }
    if (user.loginMethod !== undefined) {
      const normalized = user.loginMethod ?? null;
      values.loginMethod = normalized;
      updateSet.loginMethod = normalized;
    }

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (isOwnerEmail(normalizedEmail)) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user by email: database not available");
    return undefined;
  }

  const normalized = normalizeEmail(email);
  const result = await db
    .select()
    .from(users)
    .where(eq(users.email, normalized))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function recordUserSignIn(
  userId: number,
  options: { promoteToAdmin?: boolean; name?: string | null } = {}
): Promise<User | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const updateFields: Partial<InsertUser> = {
    lastSignedIn: new Date(),
  };
  if (options.promoteToAdmin) {
    updateFields.role = "admin";
  }
  if (options.name !== undefined) {
    updateFields.name = options.name;
  }

  await db.update(users).set(updateFields).where(eq(users.id, userId));
  const result = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return result[0];
}
