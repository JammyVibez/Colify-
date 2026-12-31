export const FAQS = [
  {
    q: "What does Space run?",
    a: "Space builds an application from a Git repository, runs it in a container, and connects it to a domain with HTTPS. Databases, services, environment variables, and deployment logs live in the same project.",
  },
  {
    q: "Can I use my own server?",
    a: "Space Cloud is ready for a new account. Platform admins can connect another server; every account chooses from the servers its workspace can access. A regular account cannot add a server to another team.",
  },
  {
    q: "Which branch starts a deployment?",
    a: "The branch shown in the application's Deploy on push card. A push to any other branch is ignored, but you can change the branch there at any time. The Deploy button starts a deployment without a push.",
  },
  {
    q: "Do pull requests get preview environments?",
    a: "Yes, when preview deployments are enabled for the application. Pull request previews appear with their own URL, status, and logs next to the production deployment.",
  },
  {
    q: "Do I need a Dockerfile?",
    a: "No. Railpack detects common Node.js, Python, Go, Ruby, and PHP projects. You can also choose a Dockerfile, a static site, a Compose file, or an Android project.",
  },
  {
    q: "Where do environment variables live?",
    a: "They are stored by Space and injected when the container starts. Space does not keep secret values in browser storage, and the UI only reveals a value when you open it.",
  },
  {
    q: "What happens when a deploy fails?",
    a: "The deployment log keeps the output from the step that failed. The previous container keeps serving traffic, and the previous image stays available for a rollback.",
  },
];

export const FEATURES = [
  "Deploy from a Git repository and branch",
  "Build and runtime logs for every deployment",
  "PostgreSQL, MySQL, MongoDB, Redis, and other databases",
  "HTTPS and domain management",
  "Environment variables stored server-side",
  "Pull request preview deployments",
  "Health-checked releases with rollback",
  "Managed Space Cloud server with optional additional servers",
];
