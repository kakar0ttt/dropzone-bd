import { describe, expect, it } from "vitest";

const facebookConfigured = Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET);

// This reaches Meta's live API and therefore belongs in deployment/secret-aware
// CI, not in the deterministic local unit-test suite.
describe.skipIf(!facebookConfigured)("Facebook app configuration", () => {
  it("obtains an app access token with the configured Facebook credentials", async () => {
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    const endpoint = new URL("https://graph.facebook.com/oauth/access_token");
    endpoint.searchParams.set("client_id", appId!);
    endpoint.searchParams.set("client_secret", appSecret!);
    endpoint.searchParams.set("grant_type", "client_credentials");
    const response = await fetch(endpoint);
    expect(response.ok).toBe(true);
    const payload = await response.json() as { access_token?: string };
    expect(payload.access_token).toBeTruthy();
  }, 15000);
});
