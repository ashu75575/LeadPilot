"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen, LogOut, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useOperatorSession } from "@/components/auth/operator-session-provider";
import { PRIMARY_NAV_ITEMS, isNavItemActive } from "./nav-items";

interface AppSidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
}

export function AppSidebar({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  mobile = false,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { operator, signOut, signingOut } = useOperatorSession();

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-sidebar-border px-3",
          collapsed && !mobile ? "justify-center" : "justify-between gap-2"
        )}
      >
        {(!collapsed || mobile) && (
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1 text-sm font-semibold tracking-tight text-sidebar-foreground outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <ShieldCheck className="size-4" />
            </span>
            <span className="truncate">LeadPilot</span>
          </Link>
        )}

        {!mobile && onToggleCollapse && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onToggleCollapse}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  className="text-muted-foreground hover:text-sidebar-foreground"
                />
              }
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex flex-1 flex-col gap-1 p-3"
      >
        {PRIMARY_NAV_ITEMS.map((item) => {
          const active = isNavItemActive(pathname, item);
          const Icon = item.icon;

          const linkElement = (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                mobile ? "min-h-11" : "h-9",
                collapsed && !mobile && "justify-center px-0",
                active
                  ? "font-medium text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId={
                    mobile ? "sidebar-active-mobile" : "sidebar-active-desktop"
                  }
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-sidebar-accent ring-1 ring-sidebar-border"
                  aria-hidden="true"
                />
              )}
              <Icon className="relative z-10 size-4 shrink-0" />
              {(!collapsed || mobile) && (
                <span className="relative z-10 truncate">{item.label}</span>
              )}
            </Link>
          );

          if (collapsed && !mobile) {
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger render={linkElement} />
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          }

          return linkElement;
        })}
      </nav>

      <Separator className="bg-sidebar-border" />

      <div className="flex flex-col gap-2 p-3">
        {(!collapsed || mobile) && (
          <div className="flex flex-col rounded-lg bg-sidebar-accent/40 px-2.5 py-2">
            <span className="truncate text-xs font-medium text-sidebar-foreground">
              {operator.name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {operator.email}
            </span>
          </div>
        )}

        <Button
          type="button"
          variant="ghost"
          size={mobile ? "lg" : "sm"}
          onClick={signOut}
          disabled={signingOut}
          className={cn(
            "justify-start text-muted-foreground hover:text-sidebar-foreground",
            mobile && "min-h-11",
            collapsed && !mobile && "justify-center px-0"
          )}
          aria-label="Sign out"
        >
          <LogOut data-icon="inline-start" />
          {(!collapsed || mobile) && (
            <span>{signingOut ? "Signing out" : "Sign out"}</span>
          )}
        </Button>
      </div>
    </div>
  );
}
