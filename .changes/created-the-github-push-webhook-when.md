---
type: fixed
---
Created the GitHub push webhook when Space created an application, so the first push could deploy

- The webhook is signed with the application secret and covers push events
- When GitHub refuses the webhook, the application keeps deploying manually and auto deploy stays off until the owner creates the hook
