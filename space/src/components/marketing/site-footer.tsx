import Link from "next/link";
import { SpaceLogo } from "@/components/logo";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "How it works", href: "#how" },
      { label: "Speed", href: "#speed" },
      { label: "Pricing", href: "#pricing" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Deploy", href: "/deploy" },
      { label: "Databases", href: "/databases" },
      { label: "Services", href: "/services" },
      { label: "Servers", href: "/servers" },
      { label: "Status", href: "/status" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "Create an account", href: "/register" },
      { label: "Forgot password", href: "/forgot-password" },
      { label: "Documentation", href: "/#features" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative border-t border-border/60 py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <SpaceLogo />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
              The fastest way to ship apps, databases, and services on your own
              servers. Managed hosting with a fast, focused interface.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-3 py-1 text-[11.5px] font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-foreground/70" />
              Self-hosted · No demo data
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {col.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("#") || link.href.startsWith("/") ? (
                      <Link
                        href={link.href}
                        className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-2 border-t border-border/60 pt-6 text-[12px] text-muted-foreground sm:flex-row sm:items-center">
          <span>Space · Deploy at the speed of thought</span>
          <Link href="/status" className="transition-colors hover:text-foreground">
            All systems status
          </Link>
        </div>
      </div>
    </footer>
  );
}
