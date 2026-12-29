import { OFFICIAL_STYLE_PLACEMENT_POINTS } from "../shared/competition";
import { COOKIE_NAME, ONE_YEAR_MS, UNAUTHED_ERR_MSG } from "../shared/const";
import { calculateEvidenceRankings } from "../shared/playerRanking";

function serializeSuperjson(value: unknown): { json: unknown; meta?: { values: Record<string, string[]> } } {
  const values: Record<string, string[]> = {};
  function walk(v: unknown, path: string): unknown {
    if (v instanceof Date) {
      if (path) values[path] = ["Date"];
      return v.toISOString();
    }
    if (Array.isArray(v)) {
      return v.map((item, idx) => walk(item, path ? `${path}.${idx}` : String(idx)));
    }
    if (v && typeof v === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        if (val === undefined) continue;
        out[k] = walk(val, path ? `${path}.${k}` : k);
      }
      return out;
    }
    return v;
  }
  const json = walk(value, "");
  return Object.keys(values).length > 0 ? { json, meta: { values } } : { json };
}

function deserializeSuperjson(slot: unknown): unknown {
  if (slot && typeof slot === "object" && "json" in (slot as Record<string, unknown>)) {
    return (slot as { json: unknown }).json;
  }
  return slot;
}

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  JWT_SECRET?: string;
}

type ShowcaseUser = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  role: "user" | "admin";
  createdAt: Date;
  updatedAt: Date;
  lastSignedIn: Date;
};

const CREATED = new Date("2026-08-01T12:00:00.000Z");
const FALLBACK_SECRET = "dropzone-bd-cloudflare-showcase-session-key";

const PLAYERS = [
  { id: 1, displayName: "Rafin VX", pubgUid: "585210488137", bio: "End-zone caller with a calm late-game record across Dhaka and national scrim lobbies.", primaryRole: "IGL" as const, availability: "Signed" as const, district: "Dhaka", university: "North South University", avatarUrl: null, isUidVerified: true, isIdentityVerified: true, kills: 126, damage: 31420, assists: 47, kdRatio: "3.18", survivalRate: "73.00", squadId: 1 },
  { id: 2, displayName: "Nox 47", pubgUid: "592044118204", bio: "High-impact entry fragger seeking a verified Tier-1 Bangladesh roster.", primaryRole: "Slayer" as const, availability: "Free Agent" as const, district: "Chattogram", university: "Independent", avatarUrl: null, isUidVerified: true, isIdentityVerified: true, kills: 143, damage: 35210, assists: 29, kdRatio: "3.64", survivalRate: "67.00", squadId: null },
  { id: 3, displayName: "Mira SK", pubgUid: "574109822311", bio: "Utility-first support with strong revive, cover-smoke, and trade numbers.", primaryRole: "Support" as const, availability: "Signed" as const, district: "Rajshahi", university: "RUET", avatarUrl: null, isUidVerified: true, isIdentityVerified: true, kills: 88, damage: 28740, assists: 64, kdRatio: "2.91", survivalRate: "76.00", squadId: 3 },
  { id: 4, displayName: "Raven DX", pubgUid: "563991204718", bio: "Zone-info scout currently taking a short break while retaining a verified career record.", primaryRole: "Scout" as const, availability: "Inactive" as const, district: "Khulna", university: "Khulna University", avatarUrl: null, isUidVerified: true, isIdentityVerified: false, kills: 63, damage: 19910, assists: 41, kdRatio: "2.48", survivalRate: "70.00", squadId: 4 },
  { id: 5, displayName: "Tarin 2K", pubgUid: "599120488210", bio: "Primary assaulter for NOVA-9 with consistent mid-game clutch finishes on Erangel.", primaryRole: "Slayer" as const, availability: "Signed" as const, district: "Dhaka", university: "BRAC University", avatarUrl: null, isUidVerified: true, isIdentityVerified: true, kills: 134, damage: 33800, assists: 38, kdRatio: "3.42", survivalRate: "71.50", squadId: 1 },
  { id: 6, displayName: "Zayan K", pubgUid: "588332190441", bio: "Flexible secondary caller anchoring Dhaka Reign across Erangel and Miramar.", primaryRole: "Flex" as const, availability: "Signed" as const, district: "Dhaka", university: "AIUB", avatarUrl: null, isUidVerified: true, isIdentityVerified: true, kills: 112, damage: 29650, assists: 52, kdRatio: "3.05", survivalRate: "74.20", squadId: 2 },
];

const SQUADS = [
  { id: 1, organizationId: 1, organizationName: "Nova Ground", organizationVerified: true, name: "NOVA-9", slug: "nova-9", tag: "N9", captainPlayerId: 1, iglPlayerId: 1, district: "Dhaka", logoUrl: null, bio: "Structured four-player roster built around disciplined rotations, late-circle comms, and a verified Bangladesh competition record.", mediaLinks: null, isActive: true, createdAt: CREATED, updatedAt: CREATED },
  { id: 2, organizationId: 2, organizationName: "Reign Esports", organizationVerified: true, name: "Dhaka Reign", slug: "dhaka-reign", tag: "DR", captainPlayerId: 6, iglPlayerId: 6, district: "Dhaka", logoUrl: null, bio: "High-tempo Dhaka squad known for aggressive Miramar splits and consistent top-3 finishes.", mediaLinks: null, isActive: true, createdAt: CREATED, updatedAt: CREATED },
  { id: 3, organizationId: 3, organizationName: "Vertex Collective", organizationVerified: true, name: "Vertex Unit", slug: "vertex-unit", tag: "VU", captainPlayerId: 3, iglPlayerId: 3, district: "Rajshahi", logoUrl: null, bio: "Rajshahi university-backed roster focusing on utility control and late-zone survival.", mediaLinks: null, isActive: true, createdAt: CREATED, updatedAt: CREATED },
  { id: 4, organizationId: 4, organizationName: "Crimson Network", organizationVerified: false, name: "Crimson Tide", slug: "crimson-tide", tag: "CT", captainPlayerId: 4, iglPlayerId: 4, district: "Khulna", logoUrl: null, bio: "Khulna regional contenders competing across community leagues and nightly Tier-1 scrims.", mediaLinks: null, isActive: true, createdAt: CREATED, updatedAt: CREATED },
];

const TOURNAMENTS = [
  { id: 1, organizationId: 1, organizationName: "Nova Ground", organizationSlug: "nova-ground", createdByUserId: 1, title: "DropZone Open Series", slug: "dropzone-open", description: "Bangladesh's cross-organization PUBG Mobile league with verified standings, transparent referee audits, and official-style placement scoring.", format: "League" as const, status: "Live" as const, bannerUrl: null, startsAt: new Date("2026-08-22T14:00:00.000Z"), endsAt: new Date("2026-08-30T18:00:00.000Z"), rosterLockAt: new Date("2026-08-22T11:00:00.000Z"), maxSquads: 16, mapRotation: ["Erangel", "Miramar", "Sanhok"], placementPoints: OFFICIAL_STYLE_PLACEMENT_POINTS, killPointValue: "1.00", compensationPointValue: "0.00", eligibilityRules: "Active 4-player Bangladesh roster with verified PUBG Mobile UIDs.", evidencePolicy: "Captains submit end-screen screenshots within 15 minutes of match end.", scrimTier: null, entryFee: "0.00", paymentInstructions: null, createdAt: CREATED, updatedAt: CREATED },
  { id: 2, organizationId: 2, organizationName: "Reign Esports", organizationSlug: "reign-esports", createdByUserId: 1, title: "Campus Clash: Dhaka", slug: "campus-clash", description: "Inter-university PUBG Mobile championship for verified Bangladesh campus squads across Erangel and Livik.", format: "University" as const, status: "Registration Open" as const, bannerUrl: null, startsAt: new Date("2026-09-01T14:00:00.000Z"), endsAt: new Date("2026-09-05T18:00:00.000Z"), rosterLockAt: new Date("2026-08-31T15:00:00.000Z"), maxSquads: 24, mapRotation: ["Erangel", "Livik"], placementPoints: OFFICIAL_STYLE_PLACEMENT_POINTS, killPointValue: "1.00", compensationPointValue: "0.00", eligibilityRules: "All starting squad members must list a verified university affiliation.", evidencePolicy: "End-screen capture required for every match.", scrimTier: null, entryFee: "0.00", paymentInstructions: null, createdAt: CREATED, updatedAt: CREATED },
  { id: 3, organizationId: 3, organizationName: "Vertex Collective", organizationSlug: "vertex-collective", createdByUserId: 1, title: "Last Circle Scrim #14", slug: "last-circle", description: "Nightly competitive practice lobby with automated standings calculation, check-in tracking, and protected room release.", format: "Scrim" as const, status: "Registration Open" as const, bannerUrl: null, startsAt: new Date("2026-08-28T14:30:00.000Z"), endsAt: new Date("2026-08-28T17:30:00.000Z"), rosterLockAt: new Date("2026-08-28T14:00:00.000Z"), maxSquads: 16, mapRotation: ["Erangel", "Miramar"], placementPoints: OFFICIAL_STYLE_PLACEMENT_POINTS, killPointValue: "1.00", compensationPointValue: "0.00", eligibilityRules: "Open to verified Bangladesh squads with an active captain.", evidencePolicy: "End-screen proof uploaded after each lobby.", scrimTier: "Free Scrim" as const, entryFee: "0.00", paymentInstructions: null, createdAt: CREATED, updatedAt: CREATED },
  { id: 4, organizationId: 1, organizationName: "Nova Ground", organizationSlug: "nova-ground", createdByUserId: 1, title: "Dhaka Tier-1 Pro Scrims", slug: "dhaka-tier1-pro-scrims", description: "High-intensity 4-match evening scrim series for top Bangladesh squads with verified lobby moderation.", format: "Scrim" as const, status: "Live" as const, bannerUrl: null, startsAt: new Date("2026-08-29T15:00:00.000Z"), endsAt: new Date("2026-08-29T18:00:00.000Z"), rosterLockAt: new Date("2026-08-29T14:30:00.000Z"), maxSquads: 16, mapRotation: ["Erangel", "Miramar", "Sanhok", "Erangel"], placementPoints: OFFICIAL_STYLE_PLACEMENT_POINTS, killPointValue: "1.00", compensationPointValue: "0.00", eligibilityRules: "Approved squads only; late check-ins forfeit lobby slot.", evidencePolicy: "Mandatory end-screen proof + referee review for ties.", scrimTier: "Paid Scrim" as const, entryFee: "250.00", paymentInstructions: "Submit bKash / Nagad reference after captain registration.", createdAt: CREATED, updatedAt: CREATED },
];

const MATCHES = [
  { id: 7, tournamentId: 1, matchNumber: 7, stage: "Week 2 · Main Event", mapName: "Erangel", scheduledAt: new Date("2026-08-28T14:00:00.000Z"), status: "Verified" as const },
  { id: 8, tournamentId: 1, matchNumber: 8, stage: "Week 2 · Main Event", mapName: "Miramar", scheduledAt: new Date("2026-08-28T14:50:00.000Z"), status: "Results Submitted" as const },
  { id: 9, tournamentId: 3, matchNumber: 1, stage: "Lobby A", mapName: "Erangel", scheduledAt: new Date("2026-08-28T14:35:00.000Z"), status: "Check-in Open" as const },
];

const STANDINGS = [
  { rank: 1, squadId: 1, squadName: "NOVA-9", matches: 12, bestPlacement: 1, eliminations: 53, totalPoints: 98 },
  { rank: 2, squadId: 2, squadName: "Dhaka Reign", matches: 12, bestPlacement: 1, eliminations: 49, totalPoints: 91 },
  { rank: 3, squadId: 3, squadName: "Vertex Unit", matches: 12, bestPlacement: 1, eliminations: 44, totalPoints: 84 },
  { rank: 4, squadId: 4, squadName: "Crimson Tide", matches: 12, bestPlacement: 2, eliminations: 39, totalPoints: 77 },
];

const TRYOUTS = [
  { id: 1, squadId: 2, createdByUserId: 1, title: "Dhaka Reign — Main Roster Support Tryout", description: "Seeking a vocal Support player comfortable with late-zone smoke timing, revives, and utility.", requiredRole: "Support" as const, district: "Dhaka", minVerifiedMatches: 24, closesAt: new Date("2026-09-10T18:00:00.000Z"), isOpen: true, createdAt: CREATED },
  { id: 2, squadId: 3, createdByUserId: 1, title: "Vertex Unit — Vehicle & Info Scout", description: "Looking for an aggressive Scout for Erangel and Miramar compound scouting across nightly scrims.", requiredRole: "Scout" as const, district: "Rajshahi", minVerifiedMatches: 18, closesAt: new Date("2026-09-12T18:00:00.000Z"), isOpen: true, createdAt: CREATED },
  { id: 3, squadId: 4, createdByUserId: 1, title: "Crimson Tide — Primary Entry Slayer", description: "Recruiting a high-damage close-range Slayer ready for Week 3 qualifiers and district cups.", requiredRole: "Slayer" as const, district: "Khulna", minVerifiedMatches: 30, closesAt: new Date("2026-09-15T18:00:00.000Z"), isOpen: true, createdAt: CREATED },
];

const NEWS = [
  { id: 1, authorUserId: 1, title: "How verified match evidence is changing Bangladesh community scrims", slug: "verified-match-evidence-community-scrims", summary: "Clear result states and a shared referee review trail give organizers a repeatable way to run fair events.", body: "DropZone BD separates Submitted, Under Review, Verified, and Contested records so every lobby score stays auditable.", category: "Integrity" as const, coverImageUrl: null, publishedAt: new Date("2026-08-22T12:00:00.000Z"), createdAt: CREATED, updatedAt: CREATED },
  { id: 2, authorUserId: 1, title: "NOVA-9 hold first place after a composed Erangel endgame", slug: "nova-9-hold-first-erangel-endgame", summary: "Consistent placement points and clean utility execution keep NOVA-9 seven points ahead of Dhaka Reign.", body: "With 98 verified points across 12 matches, NOVA-9 lead the DropZone Open Series standings.", category: "Tournament" as const, coverImageUrl: null, publishedAt: new Date("2026-08-24T16:00:00.000Z"), createdAt: CREATED, updatedAt: CREATED },
  { id: 3, authorUserId: 1, title: "Campus Clash: Dhaka opens university roster verification", slug: "campus-clash-dhaka-university-verification", summary: "University squads across Dhaka can now lock their starting four and substitute ahead of the September qualifier.", body: "Organizers published the official map rotation (Erangel and Livik) and roster-lock deadline.", category: "Community" as const, coverImageUrl: null, publishedAt: new Date("2026-08-26T10:00:00.000Z"), createdAt: CREATED, updatedAt: CREATED },
];

const SEASONS = [
  { id: 1, name: "Season 01 — Bangladesh Split", slug: "season-01-bangladesh-split", description: "Official seasonal standings aggregating verified matches across DropZone Open Series, Campus Clash, and Tier-1 qualifiers.", status: "Active" as const, startsAt: new Date("2026-08-01T00:00:00.000Z"), endsAt: new Date("2026-10-31T23:59:59.000Z"), createdByUserId: 1, publishedAt: CREATED, createdAt: CREATED, updatedAt: CREATED },
];

const RECRUITMENT = [
  { id: 1, listingType: "LFT" as const, headline: "Chattogram Entry Slayer (3.64 K/D) looking for Tier-1 scrim squad", details: "Available 20:00–00:00 BST nightly. Verified PUBG Mobile UID and 38 recorded competitive matches.", desiredRoles: ["Slayer", "Flex"], district: "Chattogram", closesAt: new Date("2026-09-20T18:00:00.000Z"), playerId: 2, playerName: "Nox 47", playerRole: "Slayer" as const, availability: "Free Agent" as const, squadName: null, squadTag: null, squadSlug: null },
  { id: 2, listingType: "LFO" as const, headline: "Dhaka Reign recruiting Support + Substitute IGL for Split 01", details: "Organized practice schedule with referee-verified scrims and analyst VOD reviews.", desiredRoles: ["Support", "IGL"], district: "Dhaka", closesAt: new Date("2026-09-18T18:00:00.000Z"), playerId: null, playerName: null, playerRole: null, availability: null, squadName: "Dhaka Reign", squadTag: "DR", squadSlug: "dhaka-reign" },
];

const RANKINGS = calculateEvidenceRankings([
  { playerId: 1, playerName: "Rafin VX", status: "Accepted", kills: 7, damage: 1320, assists: 3, placement: 1, survivalSeconds: 1680 },
  { playerId: 1, playerName: "Rafin VX", status: "Accepted", kills: 6, damage: 1180, assists: 4, placement: 2, survivalSeconds: 1610 },
  { playerId: 1, playerName: "Rafin VX", status: "Accepted", kills: 8, damage: 1490, assists: 2, placement: 1, survivalSeconds: 1710 },
  { playerId: 2, playerName: "Nox 47", status: "Accepted", kills: 9, damage: 1620, assists: 1, placement: 2, survivalSeconds: 1560 },
  { playerId: 2, playerName: "Nox 47", status: "Accepted", kills: 7, damage: 1390, assists: 2, placement: 3, survivalSeconds: 1480 },
  { playerId: 5, playerName: "Tarin 2K", status: "Accepted", kills: 8, damage: 1510, assists: 2, placement: 1, survivalSeconds: 1650 },
  { playerId: 3, playerName: "Mira SK", status: "Accepted", kills: 5, damage: 1090, assists: 5, placement: 2, survivalSeconds: 1690 },
  { playerId: 6, playerName: "Zayan K", status: "Accepted", kills: 6, damage: 1210, assists: 3, placement: 2, survivalSeconds: 1620 },
  { playerId: 4, playerName: "Raven DX", status: "Accepted", kills: 4, damage: 940, assists: 3, placement: 4, survivalSeconds: 1420 },
]);

function b64urlEncode(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signSession(secret: string, payload: Record<string, unknown>): Promise<string> {
  const enc = new TextEncoder();
  const header = b64urlEncode(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64urlEncode(enc.encode(JSON.stringify({ ...payload, exp: Math.floor((Date.now() + ONE_YEAR_MS) / 1000) })));
  const data = `${header}.${body}`;
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(data)));
  return `${data}.${b64urlEncode(sig)}`;
}

async function verifySession(secret: string, token: string): Promise<Record<string, unknown> | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      b64urlDecode(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1]))) as Record<string, unknown>;
    if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function getCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i !== -1 && part.slice(0, i).trim() === name) {
      return decodeURIComponent(part.slice(i + 1).trim());
    }
  }
  return undefined;
}

function sessionCookie(val: string, maxAge: number, secure: boolean): string {
  return `${COOKIE_NAME}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

class RpcError extends Error {
  constructor(public code: string, public httpStatus: number, message: string) {
    super(message);
  }
}

const CODE_NUM: Record<string, number> = {
  BAD_REQUEST: -32600,
  UNAUTHORIZED: -32001,
  FORBIDDEN: -32003,
  NOT_FOUND: -32004,
  PRECONDITION_FAILED: -32012,
};

function requireUser(user: ShowcaseUser | null): ShowcaseUser {
  if (!user) throw new RpcError("UNAUTHORIZED", 401, UNAUTHED_ERR_MSG);
  return user;
}

async function dispatchProcedure(
  proc: string,
  input: any,
  user: ShowcaseUser | null,
  ctx: { secret: string; secure: boolean; setCookies: string[] }
): Promise<unknown> {
  switch (proc) {
    case "system.health":
      return { ok: true };
    case "auth.me":
      return user;
    case "auth.providers":
      return { emailPasswordEnabled: true, googleEnabled: false };
    case "auth.login": {
      const email = String(input?.email ?? "").trim().toLowerCase();
      if (!email.includes("@")) throw new RpcError("BAD_REQUEST", 400, "Enter a valid email address.");
      const now = new Date();
      const u: ShowcaseUser = { id: 1, openId: `showcase:${email}`, name: email.split("@")[0] || "Competitor", email, loginMethod: "password", role: "user", createdAt: CREATED, updatedAt: now, lastSignedIn: now };
      const token = await signSession(ctx.secret, { openId: u.openId, name: u.name, email: u.email, role: u.role });
      ctx.setCookies.push(sessionCookie(token, Math.floor(ONE_YEAR_MS / 1000), ctx.secure));
      return { user: u };
    }
    case "auth.register": {
      const name = String(input?.name ?? "").trim();
      const email = String(input?.email ?? "").trim().toLowerCase();
      const pw = String(input?.password ?? "");
      if (name.length < 2) throw new RpcError("BAD_REQUEST", 400, "Display name must be at least 2 characters.");
      if (!email.includes("@")) throw new RpcError("BAD_REQUEST", 400, "Enter a valid email address.");
      if (pw.length < 8 || pw.length > 128) throw new RpcError("BAD_REQUEST", 400, "Password must be 8–128 characters.");
      const now = new Date();
      const u: ShowcaseUser = { id: 1, openId: `showcase:${email}`, name, email, loginMethod: "password", role: "user", createdAt: CREATED, updatedAt: now, lastSignedIn: now };
      const token = await signSession(ctx.secret, { openId: u.openId, name: u.name, email: u.email, role: u.role });
      ctx.setCookies.push(sessionCookie(token, Math.floor(ONE_YEAR_MS / 1000), ctx.secure));
      return { user: u };
    }
    case "auth.logout":
      ctx.setCookies.push(sessionCookie("", 0, ctx.secure));
      return { success: true };

    case "publicData.search": {
      const q = String(input?.query ?? "").trim().toLowerCase();
      const limit = Number(input?.limit ?? 6);
      if (!q) return [];
      return [
        ...PLAYERS.filter(p => p.displayName.toLowerCase().includes(q)).map(p => ({ id: p.id, type: "Player", title: p.displayName, context: p.squadId ? `Squad · ${SQUADS.find(s => s.id === p.squadId)?.tag}` : "Free Agent", details: `${p.primaryRole} · ${p.district}`, href: `/players/${p.id}`, priority: 0 })),
        ...SQUADS.filter(s => s.name.toLowerCase().includes(q) || s.tag.toLowerCase().includes(q)).map(s => ({ id: s.id, type: "Squad", title: s.name, context: `Tag · ${s.tag}`, details: `${s.district} · ${s.organizationName}`, href: `/teams/${s.slug}`, priority: 1 })),
        ...TOURNAMENTS.filter(e => e.title.toLowerCase().includes(q)).map(e => ({ id: e.id, type: e.format === "Scrim" ? "Scrim" : "Tournament", title: e.title, context: `${e.format} · ${e.status}`, details: e.organizationName, href: e.format === "Scrim" ? `/scrims/${e.slug}` : `/tournaments/${e.slug}`, priority: 2 })),
        ...TRYOUTS.filter(t => t.title.toLowerCase().includes(q)).map(t => ({ id: t.id, type: "Tryout", title: t.title, context: `Tryout · ${t.requiredRole}`, details: t.district, href: "/tryouts", priority: 3 })),
        ...NEWS.filter(n => n.title.toLowerCase().includes(q)).map(n => ({ id: n.id, type: "Update", title: n.title, context: n.category, details: n.summary.slice(0, 110), href: "/news", priority: 4 })),
      ].slice(0, limit);
    }
    case "publicData.players":
      return PLAYERS.filter(p => (!input?.role || p.primaryRole === input.role) && (!input?.district || p.district === input.district) && (!input?.availability || p.availability === input.availability)).slice(0, Number(input?.limit ?? 40));
    case "publicData.playerDetail": {
      const p = PLAYERS.find(x => x.id === Number(input?.id));
      if (!p) return null;
      const sq = SQUADS.find(s => s.id === p.squadId);
      return { ...p, squads: sq ? [{ id: sq.id, name: sq.name, slug: sq.slug, tag: sq.tag, accessRole: sq.captainPlayerId === p.id ? "Captain" : "Player", competitionRole: p.primaryRole, designation: "Starter" }] : [] };
    }
    case "publicData.playerMatchHistory": {
      const p = PLAYERS.find(x => x.id === Number(input?.playerId));
      if (!p) return [];
      const sq = SQUADS.find(s => s.id === p.squadId) ?? SQUADS[0];
      return [
        { matchId: 7, matchNumber: 7, mapName: "Erangel", scheduledAt: MATCHES[0].scheduledAt, tournamentTitle: TOURNAMENTS[0].title, tournamentSlug: TOURNAMENTS[0].slug, squadName: sq.name, squadSlug: sq.slug, kills: 7, damage: 1320, assists: 3 },
        { matchId: 8, matchNumber: 8, mapName: "Miramar", scheduledAt: MATCHES[1].scheduledAt, tournamentTitle: TOURNAMENTS[0].title, tournamentSlug: TOURNAMENTS[0].slug, squadName: sq.name, squadSlug: sq.slug, kills: 5, damage: 1090, assists: 4 },
      ];
    }
    case "publicData.squads":
      return SQUADS.filter(s => !input?.district || s.district === input.district).slice(0, Number(input?.limit ?? 40));
    case "publicData.squadDetail": {
      const sq = SQUADS.find(s => s.slug === input?.slug);
      if (!sq) return null;
      const roster = PLAYERS.filter(p => p.squadId === sq.id).map(p => ({ id: p.id, displayName: p.displayName, primaryRole: p.primaryRole, availability: p.availability, accessRole: sq.captainPlayerId === p.id ? "Captain" : "Player", competitionRole: p.primaryRole, designation: "Starter" }));
      return { ...sq, roster, approvedRegistrations: 3 };
    }
    case "publicData.squadComparison": {
      if (input?.leftSlug === input?.rightSlug) throw new RpcError("BAD_REQUEST", 400, "Select two different squads to compare.");
      const l = SQUADS.find(s => s.slug === input?.leftSlug);
      const r = SQUADS.find(s => s.slug === input?.rightSlug);
      if (!l || !r) return null;
      const sum = (s: typeof SQUADS[number]) => {
        const st = STANDINGS.find(x => x.squadId === s.id);
        return { id: s.id, name: s.name, tag: s.tag, slug: s.slug, district: s.district, activeRoster: 4, verifiedMatches: st?.matches ?? 12, totalEliminations: st?.eliminations ?? 40, totalPoints: st?.totalPoints ?? 80, averagePlacement: Number((2.5 + (st?.rank ?? 2) * 0.5).toFixed(2)) };
      };
      return { left: sum(l), right: sum(r) };
    }
    case "publicData.tournaments":
      return TOURNAMENTS.slice(0, Number(input?.limit ?? 40));
    case "publicData.tournamentDetail": {
      const ev = TOURNAMENTS.find(e => e.slug === input?.slug);
      return ev ? { ...ev, registrationCount: 16, matches: MATCHES.filter(m => m.tournamentId === ev.id) } : null;
    }
    case "publicData.tournamentOperations": {
      const ev = TOURNAMENTS.find(e => e.slug === input?.slug);
      return ev ? { id: ev.id, title: ev.title, slug: ev.slug, format: ev.format, status: ev.status, startsAt: ev.startsAt, rosterLockAt: ev.rosterLockAt, maxSquads: ev.maxSquads, organizationName: ev.organizationName, registrations: { approved: 16, pending: 2, capacity: ev.maxSquads }, checkIn: { ready: 14, late: 1, absent: 0, pending: 1 }, matches: MATCHES.filter(m => m.tournamentId === ev.id) } : null;
    }
    case "publicData.matchDetail": {
      const m = MATCHES.find(x => x.id === Number(input?.id)) ?? MATCHES[0];
      const ev = TOURNAMENTS.find(e => e.id === m.tournamentId) ?? TOURNAMENTS[0];
      return { ...m, tournamentTitle: ev.title, tournamentSlug: ev.slug, tournamentFormat: ev.format, verifiedResults: SQUADS.map((s, i) => ({ squadId: s.id, squadName: s.name, squadSlug: s.slug, squadTag: s.tag, placement: i + 1, eliminations: 11 - i * 2, placementPoints: String([15, 12, 10, 8][i] ?? 6), eliminationPoints: String(11 - i * 2), totalPoints: String(([15, 12, 10, 8][i] ?? 6) + (11 - i * 2)) })) };
    }
    case "publicData.tryouts":
      return TRYOUTS.slice(0, Number(input?.limit ?? 40));
    case "publicData.tryoutDetail": {
      const tr = TRYOUTS.find(x => x.id === Number(input?.id));
      if (!tr) return null;
      const sq = SQUADS.find(s => s.id === tr.squadId) ?? SQUADS[0];
      return { ...tr, squadName: sq.name, squadTag: sq.tag, squadSlug: sq.slug, organizationName: sq.organizationName };
    }
    case "publicData.news":
      return NEWS.slice(0, Number(input?.limit ?? 20));

    case "scrims.list":
      return TOURNAMENTS.filter(e => e.format === "Scrim" && (!input?.tier || e.scrimTier === input.tier)).slice(0, Number(input?.limit ?? 40));
    case "scrims.detail": {
      const sc = TOURNAMENTS.find(e => e.format === "Scrim" && e.slug === input?.slug);
      return sc ? { ...sc, registrations: SQUADS.map((s, i) => ({ id: i + 1, squadName: s.name, squadTag: s.tag, status: "Approved", assignedLobby: "Lobby A" })) } : null;
    }
    case "scrims.standings":
    case "tournamentOps.standings":
      return { provisional: STANDINGS, verified: STANDINGS };
    case "playerEvidence.rankings":
      return RANKINGS;

    case "expansion.public.seasons":
      return SEASONS;
    case "expansion.public.seasonStandings": {
      const s = SEASONS.find(x => x.slug === input?.slug);
      if (!s) return null;
      return { season: s, standings: STANDINGS.map(r => { const sq = SQUADS.find(x => x.id === r.squadId)!; return { rank: r.rank, verifiedMatches: r.matches, totalPoints: r.totalPoints.toFixed(2), totalEliminations: r.eliminations, averagePlacement: (2.3 + r.rank * 0.5).toFixed(2), squadName: sq.name, squadTag: sq.tag, squadSlug: sq.slug }; }) };
    }
    case "expansion.public.recruitment":
      return RECRUITMENT.filter(r => (!input?.type || r.listingType === input.type) && (!input?.district || r.district === input.district) && (!input?.role || r.playerRole === input.role || r.desiredRoles.includes(input.role)));
    case "expansion.public.progression": {
      const ev = TOURNAMENTS.find(e => e.slug === input?.slug);
      if (!ev) return null;
      return { event: { title: ev.title, slug: ev.slug, status: ev.status }, stages: [{ id: 1, tournamentId: ev.id, name: "Group Stage · Lobby A", sequence: 1, description: "Top 2 squads advance directly to Grand Finals.", entries: [{ id: 1, stageId: 1, sequence: 1, status: "Completed", scheduledAt: MATCHES[0].scheduledAt, note: "Verified by match referee", leftSquad: { name: "NOVA-9", tag: "N9" }, rightSquad: { id: 2, name: "Dhaka Reign", tag: "DR" }, advancingSquad: { id: 1, name: "NOVA-9", tag: "N9" } }] }] };
    }
    case "expansion.public.squadMapAnalytics":
      return [{ mapName: "Erangel", verifiedMatches: 6, eliminations: 31, totalPoints: 58, averagePlacement: 2.33 }, { mapName: "Miramar", verifiedMatches: 4, eliminations: 16, totalPoints: 28, averagePlacement: 3.25 }, { mapName: "Sanhok", verifiedMatches: 2, eliminations: 6, totalPoints: 12, averagePlacement: 3.5 }];
    case "expansion.public.playerMapAnalytics":
      return [{ mapName: "Erangel", verifiedMatches: 6, kills: 29, damage: 7420, assists: 11, averageSurvivalMinutes: 27.4 }, { mapName: "Miramar", verifiedMatches: 4, kills: 17, damage: 4610, assists: 8, averageSurvivalMinutes: 24.8 }];
    case "expansion.public.announcements":
      return [{ id: 1, title: "Week 2 Check-In Window Open", body: "All 16 approved squads must confirm roster readiness 30 minutes before Erangel launch.", audience: "Public", publishedAt: new Date("2026-08-28T12:00:00.000Z") }];

    case "account.overview": {
      const u = requireUser(user);
      return {
        account: { name: u.name, email: u.email, role: u.role, createdAt: u.createdAt, lastSignedIn: u.lastSignedIn },
        player: { ...PLAYERS[0], legacy: { status: "Verified", claimedAt: CREATED, verifiedAt: CREATED } },
        squads: [{ squadId: 1, squadName: "NOVA-9", squadSlug: "nova-9", squadTag: "N9", squadActive: true, accessRole: "Captain", competitionRole: "IGL", status: "Active" }],
        registrations: [{ registrationId: 1, tournamentTitle: TOURNAMENTS[0].title, tournamentSlug: TOURNAMENTS[0].slug, squadName: "NOVA-9", squadTag: "N9", registrationStatus: "Approved", assignedLobby: "Lobby A", registeredAt: CREATED }],
        organizations: [{ id: 1, name: "Nova Ground", slug: "nova-ground", district: "Dhaka", role: "Owner" }],
        collaborationInvitations: [],
        notifications: [{ id: 1, type: "System", title: "Portfolio Showcase Active", body: "Running on Cloudflare Workers Edge with zero cold starts.", href: "/tournaments", isRead: false, createdAt: new Date() }],
        evidence: [],
        summary: { activeSquads: 1, pendingSquadInvitations: 0, unreadNotifications: 1, evidenceCount: 0, registrationCount: 1 },
      };
    }
    case "accountExtras.follows":
    case "expansion.availability.mine":
    case "expansion.recruitment.mine":
    case "playerEvidence.listMine":
    case "playerEvidence.reviewQueue":
    case "playerEvidence.legacyRecoveryQueue":
    case "organizer.myCollaborationInvitations":
    case "organizer.tryoutApplications":
    case "operationsEnhancements.audit.list":
    case "operationsEnhancements.moderation.mine":
    case "operationsEnhancements.moderation.queue":
    case "operationsEnhancements.templates.list":
    case "tournamentOps.checkInBoard":
    case "notifications.custom.recipients":
      requireUser(user);
      return [];
    case "accountExtras.preferences":
      requireUser(user);
      return { notifySquadUpdates: true, notifyTournamentUpdates: true, notifyTryoutUpdates: true, notifyOrganizationUpdates: true, onboardingDismissed: false };
    case "notifications.mine":
      requireUser(user);
      return [{ id: 1, type: "System", title: "Welcome to DropZone BD Showcase", body: "Explore tournaments, scrims, verified rankings, and squad analytics hosted on Cloudflare Workers.", href: "/tournaments", isRead: false, createdAt: new Date() }];
    case "playerEvidence.legacyStatus":
      requireUser(user);
      return { player: { id: 1, displayName: PLAYERS[0].displayName, pubgUid: PLAYERS[0].pubgUid }, legacy: { status: "Verified", claimedAt: CREATED, verifiedAt: CREATED, exceptionReason: null }, facebookConnectUrl: "/api/facebook/login" };
    case "organizer.myOrganizations":
      requireUser(user);
      return [{ id: 1, name: "Nova Ground", slug: "nova-ground", district: "Dhaka", isVerified: true }];
    case "organizer.operationsContext":
      requireUser(user);
      return { organizations: [], tournaments: TOURNAMENTS, tryouts: TRYOUTS };
    case "tournamentOps.captainWorkspace":
      requireUser(user);
      return { player: PLAYERS[0], squads: [{ ...SQUADS[0], roster: PLAYERS.filter(p => p.squadId === 1), registrations: [], matches: MATCHES.filter(m => m.tournamentId === 1) }], pendingInvitations: [], openTournaments: TOURNAMENTS };
    case "platformHealth.latest":
      requireUser(user);
      return { setting: null, runs: [] };
    case "expansion.owner.overview":
      requireUser(user);
      throw new RpcError("FORBIDDEN", 403, "Owner command center is disabled in public showcase mode.");

    default:
      requireUser(user);
      throw new RpcError("PRECONDITION_FAILED", 412, "This portfolio showcase is read-only. Full write workflows run on the self-hosted Node + MySQL server.");
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/healthz") {
      return new Response(
        JSON.stringify({ ok: true, runtime: "cloudflare-workers", mode: "portfolio-showcase" }),
        { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } }
      );
    }

    if (url.pathname.startsWith("/api/trpc/")) {
      const secret = env.JWT_SECRET || FALLBACK_SECRET;
      const secure = url.protocol === "https:";
      const rawToken = getCookie(request.headers.get("cookie"), COOKIE_NAME);
      let user: ShowcaseUser | null = null;
      if (rawToken) {
        const claims = await verifySession(secret, rawToken);
        if (claims && typeof claims.openId === "string") {
          const now = new Date();
          user = {
            id: 1,
            openId: claims.openId,
            name: typeof claims.name === "string" ? claims.name : "Competitor",
            email: typeof claims.email === "string" ? claims.email : null,
            loginMethod: "password",
            role: claims.role === "admin" ? "admin" : "user",
            createdAt: CREATED,
            updatedAt: now,
            lastSignedIn: now,
          };
        }
      }

      const procs = url.pathname.slice("/api/trpc/".length).split(",").filter(Boolean);
      const isBatch = url.searchParams.get("batch") === "1";

      let rawInputs: Record<string, unknown> = {};
      if (request.method === "GET") {
        const qInput = url.searchParams.get("input");
        if (qInput) {
          try { rawInputs = JSON.parse(qInput); } catch {}
        }
      } else {
        try { rawInputs = (await request.json()) as Record<string, unknown>; } catch {}
      }

      const setCookies: string[] = [];
      const results = await Promise.all(
        procs.map(async (proc, idx) => {
          const slot = isBatch ? rawInputs[String(idx)] : rawInputs;
          const decodedInput = deserializeSuperjson(slot);
          try {
            const data = await dispatchProcedure(proc, decodedInput, user, { secret, secure, setCookies });
            return { ok: true as const, status: 200, body: { result: { data: serializeSuperjson(data) } } };
          } catch (err) {
            const rpcErr = err instanceof RpcError ? err : new RpcError("BAD_REQUEST", 400, err instanceof Error ? err.message : "Request failed");
            return {
              ok: false as const,
              status: rpcErr.httpStatus,
              body: {
                error: serializeSuperjson({
                  message: rpcErr.message,
                  code: CODE_NUM[rpcErr.code] ?? -32603,
                  data: { code: rpcErr.code, httpStatus: rpcErr.httpStatus, path: proc },
                }),
              },
            };
          }
        })
      );

      const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
      for (const c of setCookies) headers.append("set-cookie", c);
      const status = isBatch ? (results.every(r => r.ok) ? 200 : 207) : (results[0]?.status ?? 200);
      const payload = isBatch ? results.map(r => r.body) : results[0]?.body;
      return new Response(JSON.stringify(payload), { status: status === 207 ? 200 : status, headers });
    }

    if (url.pathname.startsWith("/api/")) {
      return new Response(JSON.stringify({ error: "Disabled in portfolio showcase mode." }), {
        status: 404,
        headers: { "content-type": "application/json; charset=utf-8" },
      });
    }

    const assetResponse = await env.ASSETS.fetch(
      new Request(request.url, { method: request.method })
    );
    const headers = new Headers(assetResponse.headers);
    const existingEtag = headers.get("etag");
    if (existingEtag) {
      headers.set("etag", existingEtag.replace(/"$/, '-ct2"'));
    }
    const existingCt = (headers.get("content-type") ?? "").toLowerCase();
    if (!existingCt || existingCt.startsWith("text/plain") || existingCt.startsWith("application/octet-stream")) {
      const p = url.pathname.toLowerCase();
      if (p.endsWith(".js") || p.endsWith(".mjs")) {
        headers.set("content-type", "application/javascript; charset=utf-8");
      } else if (p.endsWith(".css")) {
        headers.set("content-type", "text/css; charset=utf-8");
      } else if (p.endsWith(".json")) {
        headers.set("content-type", "application/json; charset=utf-8");
      } else if (p.endsWith(".svg")) {
        headers.set("content-type", "image/svg+xml");
      } else if (p.endsWith(".png")) {
        headers.set("content-type", "image/png");
      } else if (p.endsWith(".jpg") || p.endsWith(".jpeg")) {
        headers.set("content-type", "image/jpeg");
      } else if (p.endsWith(".webp")) {
        headers.set("content-type", "image/webp");
      } else if (p.endsWith(".ico")) {
        headers.set("content-type", "image/x-icon");
      } else {
        headers.set("content-type", "text/html; charset=utf-8");
      }
    }
    if (url.pathname.startsWith("/assets/") && !headers.get("cache-control")) {
      headers.set("cache-control", "public, max-age=31536000, immutable");
    }
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};
