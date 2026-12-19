"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import {
  ApiError,
  fetchCurrentOperator,
  logoutOperator,
  type Operator,
} from "@/lib/api";
import { BackendStatus } from "@/components/backend-status";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function WorkspacePage() {
  const router = useRouter();
  const [operator, setOperator] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const handleSessionError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to verify operator session."
      );
      setLoading(false);
    },
    [router]
  );

  const handleSessionSuccess = useCallback((current: Operator) => {
    setOperator(current);
    setErrorMessage(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    fetchCurrentOperator()
      .then((current) => {
        if (active) handleSessionSuccess(current);
      })
      .catch((err) => {
        if (active) handleSessionError(err);
      });

    return () => {
      active = false;
    };
  }, [handleSessionSuccess, handleSessionError]);

  function handleRetry() {
    setLoading(true);
    setErrorMessage(null);
    fetchCurrentOperator()
      .then(handleSessionSuccess)
      .catch(handleSessionError);
  }

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logoutOperator();
    } finally {
      router.replace("/login");
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Verifying operator session</span>
        </div>
      </main>
    );
  }

  if (errorMessage) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <div className="flex w-full max-w-md flex-col gap-4">
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
          <div className="flex items-center gap-3">
            <Button onClick={handleRetry} variant="outline">
              Retry
            </Button>
            <Button onClick={() => router.replace("/login")} variant="ghost">
              Go to sign in
            </Button>
          </div>
        </div>
      </main>
    );
  }

  if (!operator) {
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="size-4 text-foreground" />
            <span className="text-sm font-medium text-foreground">
              LeadPilot
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-foreground">
                {operator.name}
              </p>
              <p className="text-xs text-muted-foreground">{operator.email}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={signingOut}
            >
              {signingOut ? (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              ) : (
                <LogOut data-icon="inline-start" />
              )}
              {signingOut ? "Signing out" : "Sign out"}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-medium tracking-tight text-foreground">
            Operator workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {operator.name} ({operator.email})
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">
                Session status
              </CardTitle>
              <CardDescription>
                Authenticated single-operator session is active.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
              <div className="flex items-center justify-between border-b border-border py-1.5">
                <span>Operator</span>
                <span className="font-medium text-foreground">
                  {operator.name}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span>Email</span>
                <span className="font-mono text-xs text-foreground">
                  {operator.email}
                </span>
              </div>
            </CardContent>
          </Card>
          <BackendStatus />
        </div>
      </main>
    </div>
  );
}
