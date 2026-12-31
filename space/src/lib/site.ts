const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SPACE_URL;
const publicFallback = "https://space.89-144-46-190.sslip.io";

export const SITE_URL = (
  configuredSiteUrl && !/localhost|127\.0\.0\.1/.test(configuredSiteUrl) ? configuredSiteUrl : publicFallback
).replace(/\/+$/, "");

export const SITE_NAME = "Space";
export const SITE_TAGLINE = "Deploy apps and databases on infrastructure you control";
export const SITE_DESCRIPTION =
  "Connect a Git repository and Space builds it, starts it, and gives you a live URL, logs, domains, and HTTPS. Databases and services share the same workspace.";

export const SITE_KEYWORDS = [
  "hosting platform",
  "deploy apps",
  "PaaS",
  "self-hosted PaaS",
  "Docker hosting",
  "Git deploy",
  "preview environments",
  "database hosting",
  "Coolify",
  "Railway alternative",
  "Vercel alternative",
  "Render alternative",
];

export const PUBLIC_ROUTES = [
  { path: "/", priority: 1, changeFrequency: "weekly" as const },
  { path: "/status", priority: 0.8, changeFrequency: "daily" as const },
  { path: "/login", priority: 0.5, changeFrequency: "monthly" as const },
  { path: "/register", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/forgot-password", priority: 0.3, changeFrequency: "yearly" as const },
];
