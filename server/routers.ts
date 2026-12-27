import crypto from "node:crypto";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  clearLoginEmailLimit,
  consumeLoginAttempt,
  consumeRegisterAttempt,
  getClientIp,
} from "./_core/authRateLimit";
import { getSessionCookieOptions } from "./_core/cookies";
import { isGoogleOAuthConfigured, isOwnerEmail } from "./_core/env";
import {
  hashPassword,
  normalizeEmail,
  verifyPasswordConstantTime,
} from "./_core/password";
import { sdk } from "./_core/sdk";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { organizerRouter } from "./routers/organizer";
import { publicDataRouter } from "./routers/publicData";
import { playerEvidenceRouter } from "./routers/playerEvidence";
import { scrimsRouter } from "./routers/scrims";
import { workflowRouter } from "./routers/workflow";
import { tournamentOpsRouter } from "./routers/tournamentOps";
import { notificationsRouter } from "./routers/notifications";
import { accountRouter } from "./routers/account";
import { accountExtrasRouter } from "./routers/accountExtras";
import { operationsEnhancementsRouter } from "./routers/operationsEnhancements";
import { platformHealthRouter } from "./routers/platformHealth";
import { expansionRouter } from "./routers/expansion";

const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .max(320);

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.");

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => {
      if (!opts.ctx.user) return null;
      const { ...safeUser } = opts.ctx.user;
      if ("passwordHash" in safeUser) {
        delete (safeUser as Record<string, unknown>).passwordHash;
      }
      return safeUser;
    }),

    providers: publicProcedure.query(() => ({
      emailPasswordEnabled: true,
      googleEnabled: isGoogleOAuthConfigured(),
    })),

    register: publicProcedure
      .input(
        z.object({
          name: z
            .string()
            .trim()
            .min(2, "Display name must be at least 2 characters.")
            .max(80, "Display name must be at most 80 characters."),
          email: emailSchema,
          password: passwordSchema,
        })
      )
      .mutation(async ({ ctx, input }) => {
        consumeRegisterAttempt(getClientIp(ctx.req));

        const database = await db.getDb();
        if (!database) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Database unavailable. Please try again later.",
          });
        }

        const email = normalizeEmail(input.email);
        const existing = await db.getUserByEmail(email);
        if (existing) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "An account with this email already exists. Please sign in instead.",
          });
        }

        const passwordHash = await hashPassword(input.password);
        const openId = `local:${crypto.randomUUID()}`;
        const role = isOwnerEmail(email) ? "admin" : "user";

        await db.upsertUser({
          openId,
          name: input.name,
          email,
          passwordHash,
          loginMethod: "password",
          role,
          lastSignedIn: new Date(),
        });

        const created = await db.getUserByOpenId(openId);
        if (!created) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Account could not be created. Please try again.",
          });
        }

        const sessionToken = await sdk.createSessionToken(created.openId, {
          name: created.name || "",
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });

        return { user: db.sanitizeUser(created) };
      }),

    login: publicProcedure
      .input(
        z.object({
          email: emailSchema,
          password: z.string().min(1, "Password is required.").max(128),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const email = normalizeEmail(input.email);
        const clientIp = getClientIp(ctx.req);
        consumeLoginAttempt(clientIp, email);

        const database = await db.getDb();
        if (!database) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Database unavailable. Please try again later.",
          });
        }

        const existing = await db.getUserByEmail(email);
        const validPassword = await verifyPasswordConstantTime(
          input.password,
          existing?.passwordHash
        );

        if (!existing || !validPassword) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Invalid email or password",
          });
        }

        clearLoginEmailLimit(email);

        const shouldPromote =
          isOwnerEmail(existing.email) && existing.role !== "admin";
        const updated =
          (await db.recordUserSignIn(existing.id, {
            promoteToAdmin: shouldPromote,
          })) ?? existing;

        const sessionToken = await sdk.createSessionToken(updated.openId, {
          name: updated.name || "",
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });

        return { user: db.sanitizeUser(updated) };
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  organizer: organizerRouter,
  publicData: publicDataRouter,
  playerEvidence: playerEvidenceRouter,
  scrims: scrimsRouter,
  workflow: workflowRouter,
  tournamentOps: tournamentOpsRouter,
  notifications: notificationsRouter,
  account: accountRouter,
  accountExtras: accountExtrasRouter,
  operationsEnhancements: operationsEnhancementsRouter,
  platformHealth: platformHealthRouter,
  expansion: expansionRouter,
});

export type AppRouter = typeof appRouter;
