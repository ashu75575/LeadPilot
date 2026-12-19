"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Settings, Sun } from "lucide-react";
import { cn } from "cn";
import { PageHeader } from "@/components/shared/page-header";
import { useTheme, type ThemePreference } from "@/components/theme/theme-provider";
import { BackendStatus } from "@/components/backend-status";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const emptySubscribe = () => () => {};

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  Icon: typeof Moon;
}> = [
  {
    value: "light",
    label: "Light (Default)",
    description: "Crisp neutral surface for daytime admissions work.",
    Icon: Sun,
  },
  {
    value: "dark",
    label: "Dark",
    description: "Low-glare slate surfaces for dim environments.",
    Icon: Moon,
  },
  {
    value: "system",
    label: "System",
    description: "Follows your operating system appearance setting.",
    Icon: Monitor,
  },
];

export function SettingsClient() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const currentTheme = mounted ? theme : "light";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Appearance, workspace defaults, and API connectivity."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">Appearance</CardTitle>
            <CardDescription>
              Choose how LeadPilot renders across your workspace. Light theme
              is active by default.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              role="radiogroup"
              aria-label="Color theme"
              className="grid gap-2.5 sm:grid-cols-3"
            >
              {THEME_OPTIONS.map((option) => {
                const selected = currentTheme === option.value;
                const Icon = option.Icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      "flex min-h-24 flex-col justify-between rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-background/60 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        className={cn(
                          "size-4",
                          selected ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          selected ? "bg-primary" : "bg-border"
                        )}
                      />
                    </div>
                    <div className="mt-2 flex flex-col gap-0.5">
                      <span className="text-sm font-medium text-foreground">
                        {option.label}
                      </span>
                      <span className="text-xs leading-snug text-muted-foreground">
                        {option.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">
              Institute configuration
            </CardTitle>
            <CardDescription>
              Operational defaults used for follow-up schedules and reporting.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between border-b border-border py-2">
              <span className="text-muted-foreground">Timezone</span>
              <span className="font-mono text-xs text-foreground">
                Asia/Kolkata
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border py-2">
              <span className="text-muted-foreground">Currency</span>
              <span className="font-mono text-xs text-foreground">INR (₹)</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Settings className="size-3.5" />
                Catalog management
              </span>
              <span className="text-xs text-muted-foreground">
                4 courses • 5 sources active
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <BackendStatus />
    </div>
  );
}
