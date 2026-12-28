"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import {
  ApiError,
  fetchCurrentOperator,
  logoutOperator,
  type Operator,
} from "@/lib/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface OperatorSessionContextValue {
  operator: Operator;
  signingOut: boolean;
  signOut: () => Promise<void>;
  refreshSession: () => void;
}

const OperatorSessionContext =
  createContext<OperatorSessionContextValue | null>(null);

export function useOperatorSession() {
  const ctx = useContext(OperatorSessionContext);
  if (!ctx) {
    throw new Error(
      "useOperatorSession must be used inside OperatorSessionProvider"
    );
  }
  return ctx;
}

export function OperatorSessionProvider({ children }: { children: ReactNode }) {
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
    setSigningOut(false);
    setLoading(false);
  }, []);

  const verifySession = useCallback(() => {
    setLoading(true);
    setErrorMessage(null);
    fetchCurrentOperator()
      .then(handleSessionSuccess)
      .catch(handleSessionError);
  }, [handleSessionSuccess, handleSessionError]);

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

  const signOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await logoutOperator();
    } finally {
      setOperator(null);
      setErrorMessage(null);
      setLoading(true);
      setSigningOut(false);
      router.replace("/login");
    }
  }, [router]);

  if (loading) {
    return (
      <div
        className="flex min-h-screen w-full bg-background"
        aria-busy="true"
        aria-label="Verifying operator session"
      >
        <aside className="hidden w-60 shrink-0 flex-col gap-4 border-r border-sidebar-border bg-sidebar p-4 md:flex">
          <Skeleton className="h-8 w-36" />
          <div className="flex flex-col gap-2 pt-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </aside>
        <div className="flex flex-1 flex-col">
          <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-24" />
          </header>
          <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 p-4 sm:p-6">
            <Skeleton className="h-7 w-48" />
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-36 w-full rounded-xl" />
              <Skeleton className="h-36 w-full rounded-xl" />
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="flex w-full max-w-md flex-col gap-4">
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
          <div className="flex items-center gap-3">
            <Button onClick={verifySession} variant="outline">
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
    <OperatorSessionContext.Provider
      value={{
        operator,
        signingOut,
        signOut,
        refreshSession: verifySession,
      }}
    >
      {children}
    </OperatorSessionContext.Provider>
  );
}
