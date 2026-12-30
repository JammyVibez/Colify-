"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTheme } from "next-themes";
import {
  Activity,
  Boxes,
  Database,
  Gauge,
  Globe2,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  Rocket,
  Search,
  Server,
  Settings,
  Sun,
  Users,
  FolderKanban,
  History,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CommandPalette({ open, onOpenChange }: Props) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const go = React.useCallback(
    (href: string) => {
      onOpenChange(false);
      router.push(href);
    },
    [onOpenChange, router],
  );

  const signOut = React.useCallback(async () => {
    onOpenChange(false);
    await fetch("/api/session", { method: "DELETE" });
    window.location.href = "/";
  }, [onOpenChange]);

  const itemClass =
    "flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] text-foreground/85 outline-none transition-colors data-[selected=true]:bg-accent data-[selected=true]:text-foreground [&_svg]:size-4 [&_svg]:text-muted-foreground";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[16%] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-[0_40px_120px_-20px_rgba(0,0,0,0.85)]"
        >
          <DialogPrimitive.Title className="sr-only">Command menu</DialogPrimitive.Title>
          <Command label="Command menu" loop>
            <div className="flex items-center gap-2.5 border-b border-border px-4">
              <Search className="size-4 text-muted-foreground" />
              <Command.Input
                autoFocus
                placeholder="Search pages and actions…"
                className="h-13 flex-1 bg-transparent py-4 text-sm outline-none placeholder:text-muted-foreground"
              />
              <kbd className="hidden rounded-md border border-border bg-surface-1 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
                ESC
              </kbd>
            </div>
            <Command.List className="max-h-[360px] overflow-y-auto p-2">
              <Command.Empty className="py-10 text-center text-sm text-muted-foreground">
                No results found.
              </Command.Empty>

              <Command.Group
                heading="Navigate"
                className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {[
                  { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard" },
                  { icon: Rocket, label: "New deploy", href: "/deploy" },
                  { icon: FolderKanban, label: "Projects", href: "/projects" },
                  { icon: Boxes, label: "Applications", href: "/applications" },
                  { icon: Globe2, label: "Domains", href: "/domains" },
                  { icon: Zap, label: "Speed Insights", href: "/speed-insights" },
                  { icon: Database, label: "Databases", href: "/databases" },
                  { icon: Server, label: "Servers", href: "/servers" },
                  { icon: History, label: "Deployments", href: "/deployments" },
                  { icon: Gauge, label: "Usage and cost", href: "/usage" },
                  { icon: Activity, label: "Operations", href: "/operations" },
                  { icon: Users, label: "Team", href: "/team" },
                  { icon: Settings, label: "Settings", href: "/settings" },
                ].map((item) => (
                  <Command.Item
                    key={item.href}
                    value={item.label}
                    onSelect={() => go(item.href)}
                    className={itemClass}
                  >
                    <item.icon />
                    {item.label}
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group
                heading="Actions"
                className="mt-2 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                <Command.Item value="Deploy a new app" onSelect={() => go("/deploy")} className={itemClass}>
                  <Plus />
                  Deploy a new app
                </Command.Item>
                <Command.Item
                  value="Toggle theme light dark"
                  onSelect={() => {
                    setTheme(resolvedTheme === "dark" ? "light" : "dark");
                  }}
                  className={cn(itemClass)}
                >
                  {resolvedTheme === "dark" ? <Sun /> : <Moon />}
                  Toggle theme
                </Command.Item>
                <Command.Item value="Open landing page website" onSelect={() => go("/")} className={itemClass}>
                  <Gauge />
                  Open landing page
                </Command.Item>
                <Command.Item value="Sign out log out" onSelect={() => void signOut()} className={itemClass}>
                  <LogOut />
                  Sign out
                </Command.Item>
              </Command.Group>
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
