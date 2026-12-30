# Space CLI

Deploy and operate Space from a terminal. It uses the same REST API as the console.

```bash
cd space-cli
npm link            # or: node bin/space.js help

space login --url https://space.89-144-46-190.sslip.io --token <api-token>
space apps
space deploy owner/repo --branch main
space watch my-app
space logs my-app
space recover my-app
space scale my-app 3
space previews my-app
space preview my-app 42
space env push my-app .env.production
space db branch my-db preview-42
space cost
space alerts
space migrate vercel owner/repo --run --env-file .env.production
space status
```

The token is stored in `~/.space/config.json` with mode `0600`. Override it with
`SPACE_TOKEN` and the URL with `SPACE_API_URL` for CI.

Application commands accept either a UUID or the application name. Add `--json` to any
read command for machine-readable output.

`space deploy` creates the application and queues the first deploy through the same API
the console uses. It does not need the Pro AI assistant. `space recover` rolls back to the
latest previous image in one call. `space env push` imports a local `.env` into the app
before a deploy. `space watch` follows deployment status until it finishes or fails.
