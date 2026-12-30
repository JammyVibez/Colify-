"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Boxes,
  ChevronsUpDown,
  CreditCard,
  Database,
  FolderKanban,
  Gauge,
  Globe2,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Rocket,
  Search,
  Server,
  Settings,
  ShieldAlert,
  Sparkles,
  UserRound,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { SpaceLogo, SpaceMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CommandPalette } from "./command-palette";
import { useLiveRefresh } from "@/lib/use-live-refresh";
import { cn } from "@/lib/utils";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  adminOnly?: boolean;
};

type NavSection = {
  title: string;
  items: NavItem[];
};

const sections: NavSection[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, exact: true },
      { label: "New deploy", href: "/deploy", icon: Rocket },
      { label: "AI assistant", href: "/assistant", icon: Sparkles },
      { label: "Deployments", href: "/deployments", icon: History },
      { label: "Speed Insights", href: "/speed-insights", icon: Zap },
    ],
  },
  {
    title: "Resources",
    items: [
      { label: "Projects", href: "/projects", icon: FolderKanban },
      { label: "Applications", href: "/applications", icon: Boxes },
      { label: "Domains", href: "/domains", icon: Globe2 },
      { label: "Databases", href: "/databases", icon: Database },
      { label: "Services", href: "/services", icon: Layers },
      { label: "Servers", href: "/servers", icon: Server },
    ],
  },
  {
    title: "Workspace",
    items: [
      { label: "Profile", href: "/profile", icon: UserRound },
      { label: "Team", href: "/team", icon: Users },
      { label: "Usage", href: "/usage", icon: Gauge },
      { label: "Operations", href: "/operations", icon: Activity },
      { label: "Billing", href: "/billing", icon: CreditCard },
      { label: "Admin", href: "/admin", icon: ShieldAlert, adminOnly: true },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

function isActivePath(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function SidebarContent({
  pathname,
  onNavigate,
  teamName,
  isAdmin,
  onSignOut,
}: {
  pathname: string;
  onNavigate?: () => void;
  teamName: string;
  isAdmin: boolean;
  onSignOut: () => void;
}) {
  const initials = teamName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border/60 px-5">
        <Link href="/dashboard" onClick={onNavigate} aria-label="Space dashboard">
          <SpaceLogo />
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close menu"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Workspace switcher */}
      <div className="px-3.5 pt-4">
        <Link
          href="/team"
          onClick={onNavigate}
          className="group flex items-center gap-3 rounded-xl border border-border bg-surface-1 px-3 py-2.5 transition-colors hover:bg-surface-2"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-cosmic text-[11px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(161,161,170,0.9)]">
            {initials || "S"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold tracking-tight">
              {teamName}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              Workspace
            </span>
          </span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground transition-colors group-hover:text-foreground" />
        </Link>
      </div>

      {/* Navigation */}
      <nav className="no-scrollbar mt-5 flex-1 space-y-6 overflow-y-auto px-3.5 pb-4">
        {sections.map((section) => (
          <div key={section.title}>
            <p className="px-3 pb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.filter((item) => !item.adminOnly || isAdmin).map((item) => {
                const active = isActivePath(pathname, item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors",
                      active
                        ? "text-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-xl border border-primary/25 bg-primary/[0.09] shadow-[0_1px_0_rgba(255,255,255,0.05)_inset]"
                      />
                    )}
                    <item.icon
                      className={cn(
                        "relative size-[17px] shrink-0 transition-colors",
                        active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                      )}
                    />
                    <span className="relative">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="space-y-3 border-t border-border/60 px-3.5 py-4">
        <div className="rounded-xl border border-border bg-surface-1 p-3.5">
          <div className="flex items-center gap-2">
            <Server className="size-3.5 text-muted-foreground" />
            <p className="text-[12.5px] font-semibold tracking-tight">Space Cloud</p>
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
            Your workspace is live. Status, deploys, previews, and alerts stream in real time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-accent"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-400 text-[11px] font-bold text-white">
                  {initials || "S"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium">{teamName}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    Signed in through Space
                  </span>
                </span>
                <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" collisionPadding={12} className="w-56">
              <DropdownMenuLabel>Workspace</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href="/profile" onClick={onNavigate}>
                  <UserRound />
                  Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/assistant" onClick={onNavigate}>
                  <Sparkles />
                  AI assistant
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/settings" onClick={onNavigate}>
                  <Settings />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/team" onClick={onNavigate}>
                  <Users />
                  Team members
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onSignOut} className="text-foreground dark:text-foreground">
                <LogOut />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  children,
  teamName,
  isAdmin,
}: {
  children: React.ReactNode;
  teamName: string;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const live = useLiveRefresh(30_000);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const signOut = React.useCallback(async () => {
    await fetch("/api/session", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }, [router]);

  const currentLabel = React.useMemo(() => {
    for (const section of sections) {
      for (const item of section.items) {
        if (isActivePath(pathname, item)) return item.label;
      }
    }
    return "Space";
  }, [pathname]);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="relative min-h-screen">
        {/* Ambient app background */}
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-background" />
          <div className="absolute -right-[15%] -top-[20%] size-[560px] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.13),transparent_65%)] blur-3xl" />
          <div className="absolute -bottom-[20%] left-[20%] size-[520px] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.08),transparent_65%)] blur-3xl" />
          <div className="cosmic-grid absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_50%_0%,#000_10%,transparent_70%)]" />
        </div>

        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] border-r border-border/70 bg-card-solid/65 backdrop-blur-2xl lg:block">
          <SidebarContent
            pathname={pathname}
            teamName={teamName}
            isAdmin={isAdmin}
            onSignOut={() => void signOut()}
          />
        </aside>

        {/* Mobile drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
                className="fixed inset-y-0 left-0 z-50 w-[286px] border-r border-border bg-popover lg:hidden"
              >
                <SidebarContent
                  pathname={pathname}
                  teamName={teamName}
                  isAdmin={isAdmin}
                  onSignOut={() => void signOut()}
                  onNavigate={() => setMobileOpen(false)}
                />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="min-w-0 lg:pl-[268px]">
          {/* Top bar */}
          <header className="sticky top-0 z-30 border-b border-border/60 bg-background/70 backdrop-blur-xl">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="inline-flex size-9 items-center justify-center rounded-xl border border-border bg-surface-1 text-muted-foreground transition-colors hover:text-foreground lg:hidden"
              >
                <Menu className="size-4" />
              </button>

              <div className="flex min-w-0 items-center gap-2">
                <span className="hidden text-[13px] text-muted-foreground sm:inline">Space</span>
                <span className="hidden text-muted-foreground/50 sm:inline">/</span>
                <span className="truncate text-[13.5px] font-medium">{currentLabel}</span>
                <span
                  className="ml-1 hidden shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground sm:inline-flex"
                  title={live.connected ? "Live updates are connected" : "Reconnecting to live updates"}
                >
                  <span
                    className={`size-1.5 rounded-full ${live.connected ? "animate-pulse bg-emerald-400" : "bg-amber-400"}`}
                  />
                  {live.connected ? "live" : "sync"}
                </span>
              </div>

              <div className="ml-auto flex min-w-0 shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="group hidden h-9 w-[220px] items-center gap-2 rounded-xl border border-border bg-surface-1 px-3 text-xs text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground md:flex xl:w-[280px]"
                >
                  <Search className="size-3.5" />
                  <span className="flex-1 text-left">Search or jump to…</span>
                  <kbd className="rounded-md border border-border bg-background/60 px-1.5 py-0.5 font-mono text-[10px]">
                    ⌘K
                  </kbd>
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  aria-label="Open search"
                  className="inline-flex size-9 items-center justify-center rounded-xl border border-border bg-surface-1 text-muted-foreground transition-colors hover:text-foreground md:hidden"
                >
                  <Search className="size-4" />
                </button>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="sm" className="h-9">
                      <Link href="/deploy">
                        <Plus className="size-3.5" />
                        <span className="hidden sm:inline">Deploy</span>
                      </Link>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Deploy a new app</TooltipContent>
                </Tooltip>

                <ThemeToggle className="hidden size-9 sm:inline-flex" />

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="Account menu"
                      className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-400 text-[11px] font-bold text-white ring-2 ring-background transition-transform hover:scale-105 active:scale-95"
                    >
                      {teamName
                        .split(/\s+/)
                        .map((p) => p[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase() || "S"}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" collisionPadding={12} className="w-56">
                    <DropdownMenuLabel>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <SpaceMark className="size-3.5 shrink-0" />
                        <span className="truncate">{teamName}</span>
                      </span>
                    </DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link href="/profile">
                        <UserRound />
                        Profile
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/assistant">
                        <Sparkles />
                        AI assistant
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/settings">
                        <Settings />
                        Settings
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/team">
                        <Users />
                        Team
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => void signOut()} className="text-foreground dark:text-foreground">
                      <LogOut />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </header>

          {/* Content */}
          <main className="relative mx-auto w-full max-w-[1440px] break-words px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </main>

          <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 pb-8 text-[11.5px] text-muted-foreground/70 sm:px-6 lg:px-8">
            <span>Space Cloud · Deploy in seconds</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-foreground" />
              All systems operational
            </span>
          </footer>
        </div>

        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      </div>
    </TooltipProvider>
  );
}
