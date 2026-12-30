---
type: added
---
Space operations with live updates, cost budgets, spend caps, and one-click recovery

- The console streams deployment, application, service, preview, alert, and cost changes over SSE, and application logs stream live
- Failed deployments recover the previous release in one click, and the CLI can `recover`, `scale`, `preview`, `env push`, `db branch`, and `watch`
- Preview deployments can clone a real database into a preview-specific environment variable and redeploy
- The `Usage` page shows a line-item monthly estimate and a forecast, and the `Operations` page adds alerts and a migration plan before the first deploy
- A migration plan imports a pasted `.env` before the first deploy, and a hard spend cap stops new Space deploys until a team admin raises it
