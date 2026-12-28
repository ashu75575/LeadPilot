"use client";

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import {
  ApiError,
  fetchCurrentOperator,
  loginDemoOperator,
  loginOperator,
} from "@/lib/api";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const PIPELINE_PREVIEW = [
  {
    stage: "Enquiry",
    count: 14,
    cards: [
      { name: "Rohan Verma", course: "Foundation 10", meta: "Referral" },
      { name: "Kabir Malhotra", course: "CUET UG", meta: "Social Media" },
    ],
  },
  {
    stage: "Counselling",
    count: 9,
    cards: [
      { name: "Aarav Sharma", course: "JEE Integrated", meta: "Call today" },
    ],
  },
  {
    stage: "Application",
    count: 6,
    cards: [
      { name: "Priya Nair", course: "NEET Target", meta: "Docs pending" },
    ],
  },
  {
    stage: "Admitted",
    count: 4,
    cards: [
      { name: "Meera Iyer", course: "JEE Integrated", meta: "Enrolled" },
    ],
  },
];

export function LoginClient() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchCurrentOperator()
      .then(() => {
        if (active) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        if (active) {
          setSubmitting(false);
          setDemoLoading(false);
          setErrorMessage(null);
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  function handlePasswordKeyEvent(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await loginOperator(trimmedEmail, password);
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 401)) {
        setErrorMessage("Email or password is incorrect.");
      } else if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "Unable to reach the authentication service. Please try again."
        );
      }
      setSubmitting(false);
    }
  }

  async function handleDemoSignIn() {
    if (submitting || demoLoading) return;
    setErrorMessage(null);
    setDemoLoading(true);
    try {
      await loginDemoOperator();
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "Unable to reach the authentication service. Please try again."
        );
      }
      setDemoLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Checking session</span>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background lg:grid lg:grid-cols-[55%_45%]">
      {/* Mobile slim brand header */}
      <header className="flex items-center justify-between gap-4 border-b border-border bg-[#091918] px-4 py-3 text-white lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">
              LeadPilot
            </p>
            <p className="truncate text-xs text-white/70">
              Every enquiry, from first call to admission.
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <ThemeToggle />
        </div>
      </header>

      {/* Desktop Left Brand Panel (~55%) */}
      <aside
        className="relative hidden flex-col justify-between overflow-hidden bg-[#091918] p-10 text-white lg:flex xl:p-12"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 15%, rgba(20, 184, 166, 0.16), transparent 52%), linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 32px 32px, 32px 32px",
        }}
      >
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="size-5" />
          </span>
          <span className="text-base font-semibold tracking-tight">
            LeadPilot
          </span>
        </div>

        <div className="my-auto flex max-w-2xl flex-col gap-8 py-8">
          <div className="flex flex-col gap-3">
            <h2 className="text-2xl leading-snug font-semibold tracking-[-0.02em] text-white xl:text-[28px]">
              Every enquiry, from first call to admission.
            </h2>
            <p className="max-w-lg text-sm leading-relaxed text-white/65">
              Track student leads, prioritize daily callbacks, and monitor batch
              conversions in one workspace.
            </p>
          </div>

          {/* Non-interactive mini pipeline preview */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none rounded-xl border border-white/10 bg-white/[0.03] p-4"
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5 text-xs text-white/60">
              <span className="font-medium text-white/80">
                Admissions pipeline
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                Enquiry <ArrowRight className="size-3" /> Counselling{" "}
                <ArrowRight className="size-3" /> Application{" "}
                <ArrowRight className="size-3" /> Admitted
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {PIPELINE_PREVIEW.map((col) => (
                <div key={col.stage} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-1 text-[11px]">
                    <span className="truncate font-medium text-white/75">
                      {col.stage}
                    </span>
                    <span className="font-mono tabular-nums text-white/50">
                      {col.count}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {col.cards.map((card) => (
                      <div
                        key={card.name}
                        className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5"
                      >
                        <p className="truncate text-xs font-medium text-white/90">
                          {card.name}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-white/55">
                          {card.course}
                        </p>
                        <p className="mt-1.5 truncate font-mono text-[10px] text-teal-300/80">
                          {card.meta}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="text-xs text-white/45">
          Coaching Lead Management System
        </p>
      </aside>

      {/* Right Form Pane (~45%) */}
      <main className="relative flex flex-1 flex-col justify-between px-4 py-8 sm:px-8">
        <div className="hidden justify-end lg:flex">
          <ThemeToggle />
        </div>

        <div className="mx-auto my-auto w-full max-w-[380px]">
          <div className="rounded-lg bg-card p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.08)] ring-1 ring-border sm:p-8 dark:shadow-none">
            <div className="mb-6 flex flex-col gap-1.5">
              <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] text-foreground">
                Welcome back
              </h1>
              <p className="text-sm text-muted-foreground">
                Sign in with your institute credentials
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="email" className="text-[13px] font-medium">
                  Email
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoFocus
                  autoComplete="username"
                  placeholder="operator@leadpilot.app"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  className="h-11 rounded-lg"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="password"
                    className="text-[13px] font-medium"
                  >
                    Password
                  </Label>
                  <a
                    href="mailto:admin@leadpilot.app?subject=Password%20reset%20request"
                    className="rounded text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Forgot password?
                  </a>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={handlePasswordKeyEvent}
                    onKeyUp={handlePasswordKeyEvent}
                    disabled={submitting}
                    className="h-11 rounded-lg pr-10"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
                {capsLockOn && (
                  <p
                    className="text-xs text-status-warning-fg"
                    role="status"
                  >
                    Caps Lock is on
                  </p>
                )}
              </div>

              <label
                htmlFor="keep-signed-in"
                className="flex cursor-pointer items-center gap-2 text-[13px] text-foreground select-none"
              >
                <input
                  id="keep-signed-in"
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  disabled={submitting}
                  className="size-4 rounded border border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span>Keep me signed in</span>
              </label>

              <div aria-live="polite" className="empty:hidden">
                {errorMessage && (
                  <Alert variant="destructive" role="alert">
                    <AlertCircle />
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                )}
              </div>

              <Button
                type="submit"
                aria-disabled={submitting || demoLoading}
                className="mt-2 h-11 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary-hover"
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="animate-spin"
                      data-icon="inline-start"
                    />
                    Signing in…
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>

              <div className="my-1 flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted-foreground">or</span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleDemoSignIn}
                disabled={submitting || demoLoading}
                className="h-11 w-full rounded-lg text-sm font-medium"
              >
                {demoLoading ? (
                  <>
                    <Loader2
                      className="animate-spin"
                      data-icon="inline-start"
                    />
                    Opening demo…
                  </>
                ) : (
                  "Explore with demo account"
                )}
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              Don&apos;t have access?{" "}
              <a
                href="mailto:admin@leadpilot.app?subject=LeadPilot%20access%20request"
                className="rounded font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Contact your institute admin
              </a>
            </p>
          </div>
        </div>

        <footer className="mx-auto flex w-full max-w-[380px] items-center justify-between pt-6 text-xs text-muted-foreground">
          <span>v1.0</span>
          <div className="flex items-center gap-3">
            <a
              href="mailto:admin@leadpilot.app?subject=Privacy%20Inquiry"
              className="rounded underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Privacy
            </a>
            <span>© LeadPilot</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
