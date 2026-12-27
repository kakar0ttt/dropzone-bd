import { useAuth } from "@/_core/hooks/useAuth";
import { AuthForm } from "@/components/AuthDialog";
import { Crosshair, ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "wouter";
import { NavShell } from "./Platform";

const ERROR_MESSAGES: Record<string, string> = {
  "invalid-state":
    "Your sign-in session expired or did not match. Please try signing in again.",
  "google-unavailable": "Google sign-in is not enabled on this server.",
  "google-token": "Google sign-in could not be completed. Please try again.",
  "google-profile": "Could not load your Google profile. Please try again.",
  "google-unverified-email":
    "Your Google account email must be verified before signing in.",
  "google-failed": "Google sign-in failed unexpectedly. Please try again.",
  database: "Database unavailable while completing sign-in. Please retry.",
};

function getSafeNextPath(): string {
  if (typeof window === "undefined") return "/account";
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next === "/login") {
    return "/account";
  }
  return next;
}

function getInitialError(): string | null {
  if (typeof window === "undefined") return null;
  const code = new URLSearchParams(window.location.search).get("error");
  if (!code) return null;
  return ERROR_MESSAGES[code] ?? "Sign-in could not be completed. Please try again.";
}

export default function AuthPage() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();
  const nextPath = getSafeNextPath();
  const initialError = getInitialError();

  useEffect(() => {
    if (!loading && user) {
      setLocation(nextPath);
    }
  }, [loading, nextPath, setLocation, user]);

  return (
    <NavShell>
      <section className="container py-16">
        <div className="mx-auto grid max-w-[920px] grid-cols-1 gap-8 border border-white/15 bg-[#111511] p-8 md:grid-cols-[1fr_420px]">
          <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-6 md:border-r md:border-b-0 md:pr-8 md:pb-0">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="brand-mark">
                  <Crosshair size={18} />
                </span>
                <span className="eyebrow">DROPZONE BD · INDEPENDENT ACCOUNT</span>
              </div>
              <h1 className="font-['Barlow_Condensed'] text-5xl leading-[0.88] font-black tracking-tight text-[#f0f0e8]">
                SIGN IN TO <span className="text-[#f6b923]">COMPETE</span>
              </h1>
              <p className="text-sm leading-relaxed text-[#a9aea5]">
                Access your player profile, captain workspace, tournament and
                scrim registrations, verified screenshot evidence, and private
                activity feed.
              </p>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-5 text-xs text-[#bfc8bb]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#85bf58]" />
                <span>
                  Role-enforced access for Players, Captains, Organizers,
                  Referees, and Administrators.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#85bf58]" />
                <span>
                  Public leaderboards and player profiles only reflect verified
                  results and accepted evidence.
                </span>
              </div>
            </div>
          </div>

          <div>
            <AuthForm
              returnTo={nextPath}
              initialError={initialError}
              onSuccess={() => setLocation(nextPath)}
            />
          </div>
        </div>
      </section>
    </NavShell>
  );
}
