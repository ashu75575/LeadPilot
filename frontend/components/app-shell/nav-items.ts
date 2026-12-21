import {
  LayoutDashboard,
  CalendarClock,
  Users,
  BarChart3,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  matchExact?: boolean;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Follow-ups",
    href: "/follow-ups",
    icon: CalendarClock,
  },
  {
    label: "Leads",
    href: "/leads",
    icon: Users,
  },
  {
    label: "Reports",
    href: "/reports",
    icon: BarChart3,
  },
  {
    label: "AI Assistant",
    href: "/ai-assistant",
    icon: Sparkles,
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.matchExact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getPageTitleForPath(pathname: string): string {
  const matched = PRIMARY_NAV_ITEMS.find((item) =>
    isNavItemActive(pathname, item)
  );
  return matched?.label ?? "Workspace";
}
