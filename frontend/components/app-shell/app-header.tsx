"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, LogOut, CalendarPlus, ChevronDown, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useOperatorSession } from "@/components/auth/operator-session-provider";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getPageTitleForPath } from "./nav-items";

interface AppHeaderProps {
  onOpenMobileNav: () => void;
}

export function AppHeaderAccountControls({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { operator, signOut, signingOut } = useOperatorSession();

  return (
    <div className="flex shrink-0 items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={<Link href="/follow-ups?schedule=1" />}
        className={
          compact
            ? "hidden min-h-[44px] rounded-[8px] px-3 sm:inline-flex"
            : "hidden sm:inline-flex"
        }
      >
        <CalendarPlus data-icon="inline-start" />
        Schedule follow-up
      </Button>

      <div className={compact ? "[&_button]:min-h-[44px] [&_button]:min-w-[44px] [&_button]:rounded-[8px]" : ""}>
        <ThemeToggle />
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={
                compact
                  ? "min-h-[44px] gap-2 rounded-[8px] px-2.5 text-sm font-normal"
                  : "h-9 gap-2 px-2.5 text-sm font-normal"
              }
            />
          }
        >
          <span className="flex size-6 items-center justify-center rounded-full bg-primary/15 text-xs font-medium text-primary ring-1 ring-primary/25">
            {operator.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden max-w-36 truncate text-foreground lg:inline">
            {operator.name}
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex flex-col gap-0.5 py-1.5">
              <span className="truncate text-xs font-medium text-foreground">
                {operator.name}
              </span>
              <span className="truncate font-normal text-muted-foreground">
                {operator.email}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link href="/settings" />}>
              <Settings />
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={signOut}
              disabled={signingOut}
              variant="destructive"
            >
              <LogOut />
              <span>{signingOut ? "Signing out" : "Sign out"}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function AppHeader({ onOpenMobileNav }: AppHeaderProps) {
  const pathname = usePathname();
  const pageTitle = getPageTitleForPath(pathname);
  const isDashboard = pathname === "/dashboard";

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="size-11 md:hidden"
        >
          <Menu />
        </Button>
        {!isDashboard && (
          <span className="truncate text-sm font-medium text-foreground">
            {pageTitle}
          </span>
        )}
      </div>

      <AppHeaderAccountControls />
    </header>
  );
}
