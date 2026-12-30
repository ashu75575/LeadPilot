"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AppSidebar } from "./app-sidebar";
import { AppHeader } from "./app-header";

const MobileNavContext = createContext<(() => void) | null>(null);

export function useOpenMobileNav() {
  return useContext(MobileNavContext);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAiAssistant =
    pathname === "/ai-assistant" || pathname.startsWith("/ai-assistant/");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <MobileNavContext.Provider value={() => setMobileOpen(true)}>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <aside
          className={cn(
            "hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-150 md:sticky md:top-0 md:flex md:h-screen md:flex-col",
            sidebarCollapsed
              ? "md:w-16"
              : isAiAssistant
                ? "md:w-[200px]"
                : "md:w-60"
          )}
        >
          <AppSidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          />
        </aside>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-72 p-0" showCloseButton={false}>
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation</SheetTitle>
              <SheetDescription>Primary workspace navigation</SheetDescription>
            </SheetHeader>
            <AppSidebar mobile onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          {!isAiAssistant && (
            <AppHeader onOpenMobileNav={() => setMobileOpen(true)} />
          )}
          <main
            className={cn(
              "flex min-w-0 flex-1 flex-col",
              isAiAssistant
                ? "h-dvh overflow-hidden p-0"
                : "mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 lg:py-6"
            )}
          >
            {children}
          </main>
        </div>
      </div>
    </MobileNavContext.Provider>
  );
}
