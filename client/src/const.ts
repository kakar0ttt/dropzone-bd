export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

export const AUTH_MODAL_EVENT = "dropzone:open-auth";

export type AuthModalRequest = {
  mode?: "login" | "register";
  returnTo?: string;
};

function isAuthModalRequest(value: unknown): value is AuthModalRequest {
  return (
    typeof value === "object" &&
    value !== null &&
    !("nativeEvent" in value) &&
    ("mode" in value || "returnTo" in value)
  );
}

/**
 * Opens the DropZone BD sign-in / registration modal (or navigates to `/login`
 * if the global dialog is not mounted). Safe to pass directly to `onClick`.
 */
export const startLogin = (options?: AuthModalRequest | unknown) => {
  if (typeof window === "undefined") return;

  const detail: AuthModalRequest = isAuthModalRequest(options) ? options : {};
  const event = new CustomEvent<AuthModalRequest>(AUTH_MODAL_EVENT, {
    detail,
    cancelable: true,
  });
  const handled = !window.dispatchEvent(event);

  if (!handled) {
    const next =
      detail.returnTo || `${window.location.pathname}${window.location.search}`;
    const target =
      next && next !== "/login"
        ? `/login?next=${encodeURIComponent(next)}`
        : "/login";
    window.location.href = target;
  }
};
