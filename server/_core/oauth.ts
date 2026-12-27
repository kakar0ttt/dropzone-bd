import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import crypto from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions, isSecureRequest } from "./cookies";
import { ENV, isGoogleOAuthConfigured, isOwnerEmail } from "./env";
import { normalizeEmail } from "./password";
import { getAppBaseUrl, sdk } from "./sdk";

const GOOGLE_STATE_COOKIE = "dropzone_google_oauth_state";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

function getSafeReturnPath(raw: unknown): string {
  if (typeof raw !== "string") return "/account";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/account";
  return trimmed;
}

function encodeState(nonce: string, returnTo: string): string {
  return Buffer.from(JSON.stringify({ nonce, returnTo }), "utf8").toString(
    "base64url"
  );
}

function decodeState(raw: string): { nonce: string; returnTo: string } | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8")
    ) as { nonce?: unknown; returnTo?: unknown };
    if (typeof parsed.nonce !== "string" || !parsed.nonce) return null;
    return {
      nonce: parsed.nonce,
      returnTo: getSafeReturnPath(parsed.returnTo),
    };
  } catch {
    return null;
  }
}

function timingSafeMatches(a: string, b: string | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function buildGoogleOpenId(sub: string): string {
  const candidate = `google:${sub}`;
  if (candidate.length <= 64) return candidate;
  const digest = crypto.createHash("sha256").update(sub).digest("hex").slice(0, 48);
  return `google:${digest}`;
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/auth/google", (req: Request, res: Response) => {
    if (!isGoogleOAuthConfigured()) {
      res.status(503).json({ error: "Google sign-in is not configured." });
      return;
    }

    const nonce = crypto.randomBytes(24).toString("hex");
    const returnTo = getSafeReturnPath(req.query.next);
    const state = encodeState(nonce, returnTo);
    const redirectUri = `${getAppBaseUrl(req)}/api/auth/google/callback`;

    res.cookie(GOOGLE_STATE_COOKIE, nonce, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(req),
      maxAge: 10 * 60 * 1000,
      path: "/",
    });

    const authUrl = new URL(GOOGLE_AUTH_URL);
    authUrl.searchParams.set("client_id", ENV.googleClientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("prompt", "select_account");

    res.redirect(302, authUrl.toString());
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    if (!isGoogleOAuthConfigured()) {
      res.redirect(302, "/login?error=google-unavailable");
      return;
    }

    const code = typeof req.query.code === "string" ? req.query.code : "";
    const stateRaw = typeof req.query.state === "string" ? req.query.state : "";
    const parsedState = stateRaw ? decodeState(stateRaw) : null;
    const expectedNonce = parseCookieHeader(req.headers.cookie ?? "")[
      GOOGLE_STATE_COOKIE
    ];

    res.clearCookie(GOOGLE_STATE_COOKIE, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(req),
    });

    if (!code || !parsedState || !timingSafeMatches(parsedState.nonce, expectedNonce)) {
      res.redirect(302, "/login?error=invalid-state");
      return;
    }

    try {
      const redirectUri = `${getAppBaseUrl(req)}/api/auth/google/callback`;
      const tokenBody = new URLSearchParams({
        code,
        client_id: ENV.googleClientId,
        client_secret: ENV.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      });

      const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: tokenBody.toString(),
      });

      if (!tokenResponse.ok) {
        res.redirect(302, "/login?error=google-token");
        return;
      }

      const tokenPayload = (await tokenResponse.json()) as {
        access_token?: string;
      };
      if (!tokenPayload.access_token) {
        res.redirect(302, "/login?error=google-token");
        return;
      }

      const profileResponse = await fetch(GOOGLE_USERINFO_URL, {
        headers: {
          authorization: `Bearer ${tokenPayload.access_token}`,
        },
      });

      if (!profileResponse.ok) {
        res.redirect(302, "/login?error=google-profile");
        return;
      }

      const profile = (await profileResponse.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
      };

      if (!profile.sub || !profile.email || profile.email_verified === false) {
        res.redirect(302, "/login?error=google-unverified-email");
        return;
      }

      const normalizedEmail = normalizeEmail(profile.email);
      const googleOpenId = buildGoogleOpenId(profile.sub);
      const displayName = profile.name?.trim() || normalizedEmail.split("@")[0];
      const shouldBeAdmin = isOwnerEmail(normalizedEmail);

      let user =
        (await db.getUserByOpenId(googleOpenId)) ??
        (await db.getUserByEmail(normalizedEmail));

      if (user) {
        const updated = await db.recordUserSignIn(user.id, {
          promoteToAdmin: shouldBeAdmin && user.role !== "admin",
          name: user.name || displayName,
        });
        user = updated ?? user;
      } else {
        await db.upsertUser({
          openId: googleOpenId,
          email: normalizedEmail,
          name: displayName,
          loginMethod: "google",
          role: shouldBeAdmin ? "admin" : "user",
          lastSignedIn: new Date(),
        });
        user = await db.getUserByOpenId(googleOpenId);
      }

      if (!user) {
        res.redirect(302, "/login?error=database");
        return;
      }

      const sessionToken = await sdk.createSessionToken(user.openId, {
        name: user.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, {
        ...cookieOptions,
        maxAge: ONE_YEAR_MS,
      });

      res.redirect(302, parsedState.returnTo);
    } catch (error) {
      console.error("[OAuth] Google callback failed:", error);
      res.redirect(302, "/login?error=google-failed");
    }
  });
}
