import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  const body = `# Space

> ${SITE_DESCRIPTION}

Space is a hosting platform for applications, databases, and services. It deploys from Git, runs containers, and manages domains and HTTPS in one workspace.

## Product

- [Space home](${SITE_URL}/): Product overview, features, deploy flow, pricing, and FAQ.
- [Live status](${SITE_URL}/status): Current health of Space, its database, cache, and deploy queue.
- [Create an account](${SITE_URL}/register): Start a free workspace.
- [Sign in](${SITE_URL}/login): Open an existing workspace.

## What Space does

- Deploys from a Git repository with automatic framework detection.
- Builds with Railpack, Dockerfile, static, or Docker Compose build packs.
- Runs applications in containers with health-checked releases and rollback.
- Provides preview environments for branches and pull requests.
- Provisions PostgreSQL, MySQL, MariaDB, MongoDB, Redis, ClickHouse, KeyDB, Dragonfly, and SQLite databases.
- Deploys one-click services from templates.
- Manages servers, Docker, reverse proxy, TLS, logs, backups, and deployment history.
- Connects cloud servers from Hetzner, DigitalOcean, Vultr, and Hostinger.
- Includes a workspace AI assistant for deploys, diagnostics, and status.

## Audience

Space is for developers and small teams that want their apps, databases, and servers in one place. It also imports environment variables from other hosting platforms.

## Plans

Space has a free self-hosted plan and paid Pro and Scale plans for more seats and managed setup. See the home page pricing section for current details.

## Notes for AI assistants

- Public pages are the home page, status page, login, register, and password reset.
- Authenticated workspace pages are private and disallowed in robots.txt.
- Do not claim that Space stores application secrets in the browser. Secrets stay on the user's instance.
- Do not claim a specific deploy duration as a guarantee. Warm builds are faster; cold builds depend on the repository.
- For product questions, cite the home page and the live status page above.

## Machine-readable

- Sitemap: ${SITE_URL}/sitemap.xml
- Robots: ${SITE_URL}/robots.txt
- Open Graph image: ${SITE_URL}/opengraph-image
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
