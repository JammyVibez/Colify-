export const FAQS = [
  {
    q: "What powers Space behind the scenes?",
    a: "Space is a complete hosting platform. It builds your app, runs it in isolated containers, manages databases and domains, and gives you live logs and deployment history in one fast interface.",
  },
  {
    q: "Can I host apps on my own servers?",
    a: "Yes. Databases and services run next to your apps in the same workspace, with backups and connection details on one page.",
  },
  {
    q: "How fast is a deploy?",
    a: "Warm builds reuse the cache, so a small change finishes quickly: fetch, build, health check, then a zero-downtime traffic switch. Cold builds take longer. Every deploy shows its real status and logs in the dashboard.",
  },
  {
    q: "Do pull requests get preview environments?",
    a: "Yes. Space shows preview deployments for branches and pull requests alongside production deployments, with logs and status.",
  },
  {
    q: "How do I connect Space to my instance?",
    a: "Create a Space account with your email and a password. Your session stays in a secure, http-only cookie on Space servers. Space has no demo mode and no sample data.",
  },
  {
    q: "What happens to my data and secrets?",
    a: "Your environment variables, keys, and database credentials stay on your instance. Space only reads what the API returns and never stores your secrets in the browser.",
  },
  {
    q: "Can I move between plans later?",
    a: "Yes. Start self-hosted for free, and move to Pro or Scale whenever you want more seats or a managed setup. There is no lock-in.",
  },
];

export const FEATURES = [
  "Git push to production deploys",
  "Zero-downtime releases",
  "Preview environments for pull requests",
  "Managed PostgreSQL, MySQL, MongoDB, Redis, and more",
  "One-click services from templates",
  "Cloud servers on Hetzner, DigitalOcean, Vultr, and Hostinger",
  "Live logs and deployment history",
  "HTTPS and proxy management included",
];
