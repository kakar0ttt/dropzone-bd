import type { Express, Request } from "express";
import { and, eq } from "drizzle-orm";
import { playerProfiles, screenshotEvidence } from "../../drizzle/schema";
import { getDb } from "../db";
import { sdk } from "./sdk";
import {
  hasS3Config,
  isLocalStorageFallbackEnabled,
  storageGetSignedUrl,
  storageReadLocal,
} from "../storage";

async function mayReadKey(key: string, req: Request) {
  // Evidence is private source material. Other generated assets may remain
  // public, but a guessed evidence key must never yield a signed-object URL.
  if (!key.startsWith("evidence/")) return true;

  const user = await sdk.authenticateRequest(req).catch(() => null);
  if (!user) return false;
  if (user.role === "admin") return true;

  const db = await getDb();
  if (!db) return false;
  const evidence = await db
    .select({ id: screenshotEvidence.id })
    .from(screenshotEvidence)
    .innerJoin(playerProfiles, eq(screenshotEvidence.playerId, playerProfiles.id))
    .where(
      and(
        eq(screenshotEvidence.storageKey, key),
        eq(playerProfiles.userId, user.id)
      )
    )
    .limit(1);
  return Boolean(evidence[0]);
}

export function registerStorageProxy(app: Express) {
  app.get("/storage/{*key}", async (req, res) => {
    const keyParts = req.params.key;
    const rawKey = Array.isArray(keyParts) ? keyParts.join("/") : keyParts;
    let key: string;
    try {
      key = decodeURIComponent(rawKey ?? "");
    } catch {
      res.status(400).send("Invalid storage key");
      return;
    }

    if (!key || key.includes("..") || key.includes("\\") || key.includes("\0")) {
      res.status(400).send("Missing storage key");
      return;
    }

    try {
      if (!(await mayReadKey(key, req))) {
        res.status(403).send("Access denied");
        return;
      }

      if (hasS3Config()) {
        const url = await storageGetSignedUrl(key);
        res.set("Cache-Control", "no-store");
        res.redirect(307, url);
        return;
      }

      if (isLocalStorageFallbackEnabled()) {
        const file = await storageReadLocal(key);
        if (!file) {
          res.status(404).send("File not found");
          return;
        }
        res.set("Cache-Control", "no-store");
        res.set("Content-Type", file.contentType);
        res.status(200).send(file.data);
        return;
      }

      res.status(503).send("Storage backend is not configured");
    } catch (err) {
      console.error(
        "[StorageProxy] failed:",
        err instanceof Error ? err.message : err
      );
      res.status(502).send("Storage backend error");
    }
  });
}
