import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const privatePaths = [
  "/api/",
  "/dashboard",
  "/deploy",
  "/deployments",
  "/projects",
  "/applications",
  "/databases",
  "/services",
  "/servers",
  "/assistant",
  "/operations",
  "/usage",
  "/billing",
  "/settings",
  "/team",
  "/profile",
  "/admin",
  "/reset-password",
  "/github/connected",
  "/auth/callback",
];

const aiCrawlers = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Amazonbot",
  "Bytespider",
  "Meta-ExternalAgent",
  "cohere-ai",
  "YouBot",
  "Diffbot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/llms.txt", "/sitemap.xml"],
        disallow: privatePaths,
      },
      {
        userAgent: aiCrawlers,
        allow: ["/", "/llms.txt", "/sitemap.xml", "/status"],
        disallow: privatePaths,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
