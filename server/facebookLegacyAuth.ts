import crypto from "crypto";
import type { Express, Request } from "express";
import { and, eq } from "drizzle-orm";
import { playerLegacies, playerProfiles } from "../drizzle/schema";
import { getDb } from "./db";
import { isSecureRequest } from "./_core/cookies";
import { getAppBaseUrl, sdk } from "./_core/sdk";

const STATE_COOKIE = "dropzone_facebook_link_state";

export function getCookieValue(cookieHeader: string | undefined, name: string) {
  if (!cookieHeader) return undefined;
  const item = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : undefined;
}

export function buildFacebookAuthorizationUrl(appId: string, callbackUrl: string, state: string) {
  const authorizationUrl = new URL("https://www.facebook.com/v26.0/dialog/oauth");
  authorizationUrl.searchParams.set("client_id", appId);
  authorizationUrl.searchParams.set("redirect_uri", callbackUrl);
  authorizationUrl.searchParams.set("state", state);
  authorizationUrl.searchParams.set("response_type", "code");
  authorizationUrl.searchParams.set("scope", "public_profile");
  return authorizationUrl.toString();
}

export function hasValidFacebookLinkState(state: string, cookieState: string | undefined) {
  const receivedState = Buffer.from(state);
  const expectedState = Buffer.from(cookieState ?? "");
  return Boolean(state && cookieState && receivedState.length === expectedState.length && crypto.timingSafeEqual(receivedState, expectedState));
}

function redirectUri(request: Request) {
  return `${getAppBaseUrl(request)}/api/facebook/callback`;
}

export function registerFacebookLegacyRoutes(app: Express) {
  app.get("/api/facebook/login", async (req, res) => {
    const appId = process.env.FACEBOOK_APP_ID;
    if (!appId) return res.status(503).json({ error: "Facebook Login is not configured." });
    const user = await sdk.authenticateRequest(req).catch(() => null);
    if (!user) return res.status(401).json({ error: "Sign in before connecting Facebook." });
    const db = await getDb();
    const player = db ? await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.userId, user.id)).limit(1) : [];
    if (!player[0]) return res.status(412).json({ error: "Create a player profile before claiming a Facebook-linked legacy." });
    const state = crypto.randomUUID();
    res.cookie(STATE_COOKIE, state, { httpOnly: true, sameSite: "lax", secure: isSecureRequest(req), maxAge: 10 * 60 * 1000, path: "/" });
    res.redirect(buildFacebookAuthorizationUrl(appId, redirectUri(req), state));
  });

  app.get("/api/facebook/callback", async (req, res) => {
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const stateCookie = getCookieValue(req.header("cookie"), STATE_COOKIE);
    res.clearCookie(STATE_COOKIE, { path: "/" });
    if (!code || !hasValidFacebookLinkState(state, stateCookie)) return res.redirect("/legacy?facebook=invalid-state");
    const user = await sdk.authenticateRequest(req).catch(() => null);
    if (!user) return res.redirect("/legacy?facebook=session-expired");
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    if (!appId || !appSecret) return res.redirect("/legacy?facebook=unavailable");
    try {
      const tokenUrl = new URL("https://graph.facebook.com/v26.0/oauth/access_token");
      tokenUrl.searchParams.set("client_id", appId);
      tokenUrl.searchParams.set("client_secret", appSecret);
      tokenUrl.searchParams.set("redirect_uri", redirectUri(req));
      tokenUrl.searchParams.set("code", code);
      const tokenResponse = await fetch(tokenUrl);
      if (!tokenResponse.ok) return res.redirect("/legacy?facebook=token-error");
      const tokenPayload = await tokenResponse.json() as { access_token?: string };
      if (!tokenPayload.access_token) return res.redirect("/legacy?facebook=token-error");
      const userUrl = new URL("https://graph.facebook.com/v26.0/me");
      userUrl.searchParams.set("fields", "id");
      userUrl.searchParams.set("access_token", tokenPayload.access_token);
      const facebookResponse = await fetch(userUrl);
      if (!facebookResponse.ok) return res.redirect("/legacy?facebook=profile-error");
      const facebookUser = await facebookResponse.json() as { id?: string };
      if (!facebookUser.id) return res.redirect("/legacy?facebook=profile-error");
      const db = await getDb();
      if (!db) return res.redirect("/legacy?facebook=database-error");
      const player = await db.select({ id: playerProfiles.id }).from(playerProfiles).where(eq(playerProfiles.userId, user.id)).limit(1);
      if (!player[0]) return res.redirect("/legacy?facebook=profile-required");
      const existingLegacy = await db.select().from(playerLegacies).where(eq(playerLegacies.facebookAppScopedId, facebookUser.id)).limit(1);
      if (existingLegacy[0] && existingLegacy[0].playerId !== player[0].id) return res.redirect("/legacy?facebook=already-claimed");
      if (!existingLegacy[0]) await db.insert(playerLegacies).values({ playerId: player[0].id, facebookAppScopedId: facebookUser.id, status: "Claimed" });
      const legacy = await db.select({ id: playerLegacies.id }).from(playerLegacies).where(and(eq(playerLegacies.playerId, player[0].id), eq(playerLegacies.facebookAppScopedId, facebookUser.id))).limit(1);
      if (!legacy[0]) return res.redirect("/legacy?facebook=database-error");
      return res.redirect("/legacy?facebook=claimed");
    } catch {
      return res.redirect("/legacy?facebook=failed");
    }
  });
}
