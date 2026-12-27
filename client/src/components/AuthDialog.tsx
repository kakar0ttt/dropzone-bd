import { AUTH_MODAL_EVENT, type AuthModalRequest } from "@/const";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { Crosshair, Loader2, Lock, Mail, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type AuthMode = "login" | "register";

interface AuthFormProps {
  initialMode?: AuthMode;
  returnTo?: string;
  initialError?: string | null;
  onSuccess?: () => void;
}

export function AuthForm({
  initialMode = "login",
  returnTo,
  initialError = null,
  onSuccess,
}: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(initialError);

  const utils = trpc.useUtils();
  const providersQuery = trpc.auth.providers.useQuery(undefined, {
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setFormError(initialError);
  }, [initialError]);

  const finishAuth = async (
    user: { name?: string | null },
    actionLabel: string
  ) => {
    setFormError(null);
    await utils.auth.me.invalidate();
    await utils.invalidate();
    toast.success(
      user.name ? `${actionLabel}, ${user.name}.` : `${actionLabel}.`
    );
    onSuccess?.();
  };

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: async data => {
      utils.auth.me.setData(undefined, data.user);
      await finishAuth(data.user, "Signed in");
    },
    onError: error => {
      setFormError(error.message || "Could not sign in. Check your details.");
    },
  });

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: async data => {
      utils.auth.me.setData(undefined, data.user);
      await finishAuth(data.user, "Welcome to DropZone BD");
    },
    onError: error => {
      setFormError(error.message || "Could not create your account.");
    },
  });

  const isBusy = loginMutation.isPending || registerMutation.isPending;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (mode === "register") {
      if (name.trim().length < 2) {
        setFormError("Display name must be at least 2 characters.");
        return;
      }
      if (password.length < 8) {
        setFormError("Password must be at least 8 characters.");
        return;
      }
      registerMutation.mutate({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      return;
    }

    loginMutation.mutate({
      email: email.trim(),
      password,
    });
  };

  const googleHref = returnTo
    ? `/api/auth/google?next=${encodeURIComponent(returnTo)}`
    : "/api/auth/google";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 border border-white/15 bg-[#0a0d0a] p-1">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setFormError(null);
          }}
          className={`py-2 text-xs font-extrabold tracking-[0.1em] uppercase transition-colors ${
            mode === "login"
              ? "bg-[#f6b923] text-[#15170f]"
              : "text-[#aeb4ac] hover:text-white"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setFormError(null);
          }}
          className={`py-2 text-xs font-extrabold tracking-[0.1em] uppercase transition-colors ${
            mode === "register"
              ? "bg-[#f6b923] text-[#15170f]"
              : "text-[#aeb4ac] hover:text-white"
          }`}
        >
          Create Account
        </button>
      </div>

      {formError ? (
        <div
          role="alert"
          className="border border-[#e76363]/50 bg-[#e76363]/10 px-3.5 py-2.5 text-xs text-[#f5b4b4]"
        >
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "register" ? (
          <label className="block space-y-1.5">
            <span className="text-[10px] font-extrabold tracking-[0.1em] text-[#bfc8bb] uppercase">
              Display Name
            </span>
            <div className="flex items-center gap-2.5 border border-white/15 bg-[#0a0d0a] px-3 py-2.5 focus-within:border-[#f6b923]">
              <UserRound size={15} className="text-[#8f978c]" />
              <input
                type="text"
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. DhakaViper"
                className="w-full bg-transparent text-sm text-[#f0f0e8] outline-none placeholder:text-[#666e64]"
              />
            </div>
          </label>
        ) : null}

        <label className="block space-y-1.5">
          <span className="text-[10px] font-extrabold tracking-[0.1em] text-[#bfc8bb] uppercase">
            Email Address
          </span>
          <div className="flex items-center gap-2.5 border border-white/15 bg-[#0a0d0a] px-3 py-2.5 focus-within:border-[#f6b923]">
            <Mail size={15} className="text-[#8f978c]" />
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              maxLength={320}
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="player@dropzone.bd"
              className="w-full bg-transparent text-sm text-[#f0f0e8] outline-none placeholder:text-[#666e64]"
            />
          </div>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[10px] font-extrabold tracking-[0.1em] text-[#bfc8bb] uppercase">
            Password
          </span>
          <div className="flex items-center gap-2.5 border border-white/15 bg-[#0a0d0a] px-3 py-2.5 focus-within:border-[#f6b923]">
            <Lock size={15} className="text-[#8f978c]" />
            <input
              type="password"
              name="password"
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
              required
              minLength={mode === "register" ? 8 : 1}
              maxLength={128}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={
                mode === "register"
                  ? "Minimum 8 characters"
                  : "Enter your password"
              }
              className="w-full bg-transparent text-sm text-[#f0f0e8] outline-none placeholder:text-[#666e64]"
            />
          </div>
        </label>

        <button
          type="submit"
          disabled={isBusy}
          className="gold-button w-full border-0 disabled:opacity-60"
        >
          {isBusy ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              {mode === "register" ? "CREATING ACCOUNT…" : "SIGNING IN…"}
            </>
          ) : mode === "register" ? (
            "CREATE DROPZONE ACCOUNT"
          ) : (
            "SIGN IN TO DROPZONE BD"
          )}
        </button>
      </form>

      {providersQuery.data?.googleEnabled ? (
        <>
          <div className="flex items-center gap-3 text-[10px] font-bold tracking-[0.12em] text-[#7c847a] uppercase">
            <span className="h-px flex-1 bg-white/10" />
            <span>or</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>
          <a
            href={googleHref}
            className="ghost-button w-full text-center"
          >
            CONTINUE WITH GOOGLE
          </a>
        </>
      ) : null}

      <p className="text-[11px] leading-relaxed text-[#949c91]">
        Your DropZone BD session is secured with an HTTP-only cookie. Facebook
        legacy verification remains linked separately inside your Player Legacy
        workspace.
      </p>
    </div>
  );
}

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: AuthMode;
  returnTo?: string;
}

export function AuthDialog({
  open,
  onOpenChange,
  initialMode = "login",
  returnTo,
}: AuthDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[430px] rounded-none border border-white/15 bg-[#111511] p-6 text-[#f0f0e8] shadow-2xl">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex items-center gap-2.5">
            <span className="brand-mark">
              <Crosshair size={16} />
            </span>
            <span className="font-['Barlow_Condensed'] text-xl font-extrabold tracking-[0.06em]">
              DROPZONE <b className="text-[#f6b923]">BD</b>
            </span>
          </div>
          <DialogTitle className="font-['Barlow_Condensed'] text-3xl font-extrabold tracking-tight text-[#f0f0e8]">
            COMPETITOR ACCESS
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-[#a9aea5]">
            Sign in or create an account to manage your player profile, lead a
            squad, enter tournaments and scrims, or review match evidence.
          </DialogDescription>
        </DialogHeader>

        <AuthForm
          initialMode={initialMode}
          returnTo={returnTo}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function GlobalAuthDialog() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");
  const [returnTo, setReturnTo] = useState<string | undefined>(undefined);

  useEffect(() => {
    const onOpenAuth = (event: Event) => {
      event.preventDefault();
      const detail = (event as CustomEvent<AuthModalRequest>).detail;
      setMode(detail?.mode ?? "login");
      setReturnTo(
        detail?.returnTo ??
          `${window.location.pathname}${window.location.search}`
      );
      setOpen(true);
    };

    window.addEventListener(AUTH_MODAL_EVENT, onOpenAuth);
    return () => window.removeEventListener(AUTH_MODAL_EVENT, onOpenAuth);
  }, []);

  return (
    <AuthDialog
      open={open}
      onOpenChange={setOpen}
      initialMode={mode}
      returnTo={returnTo}
    />
  );
}
