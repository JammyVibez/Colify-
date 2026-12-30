const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SPACE_URL;
const publicFallback = "https://space.89-144-46-190.sslip.io";

export const SITE_URL = (
  configuredSiteUrl && !/localhost|127\.0\.0\.1/.test(configuredSiteUrl) ? configuredSiteUrl : publicFallback
).replace(/\/+$/, "");

export const SITE_NAME = "Space";
export const SITE_TAGLINE = "Deploy at the speed of thought";
export const SITE_DESCRIPTION =
  "Space is the fastest way to deploy apps, databases, and previews. Push to Git and go live in seconds on your own servers.";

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
