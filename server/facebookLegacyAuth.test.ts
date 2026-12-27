import { describe, expect, it } from "vitest";
import { buildFacebookAuthorizationUrl, getCookieValue, hasValidFacebookLinkState } from "./facebookLegacyAuth";

describe("Facebook legacy callback state", () => {
  it("reads the link state from a standard cookie header without cookie-parsing middleware", () => {
    expect(getCookieValue("session=abc; dropzone_facebook_link_state=link-state-123; theme=dark", "dropzone_facebook_link_state")).toBe("link-state-123");
  });

  it("returns undefined for missing or malformed callback state cookies", () => {
    expect(getCookieValue(undefined, "dropzone_facebook_link_state")).toBeUndefined();
    expect(getCookieValue("session=abc", "dropzone_facebook_link_state")).toBeUndefined();
  });

  it("builds the login redirect and rejects invalid callback state before any token exchange", () => {
    const url = new URL(buildFacebookAuthorizationUrl("app-id", "https://dropzone.example/api/facebook/callback", "state-123"));
    expect(url.origin).toBe("https://www.facebook.com");
    expect(url.searchParams.get("client_id")).toBe("app-id");
    expect(url.searchParams.get("redirect_uri")).toBe("https://dropzone.example/api/facebook/callback");
    expect(url.searchParams.get("state")).toBe("state-123");
    expect(hasValidFacebookLinkState("state-123", "state-123")).toBe(true);
    expect(hasValidFacebookLinkState("state-123", "different")).toBe(false);
    expect(hasValidFacebookLinkState("state-123", undefined)).toBe(false);
  });
});
