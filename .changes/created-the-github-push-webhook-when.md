---
type: fixed
---
Created the GitHub push webhook when Space created an application, so the first push could deploy

- The webhook is signed with the application secret and covers push events
- When GitHub refuses the webhook on a deploy-key application, auto deploy stays off until the owner creates the hook
- A GitHub App application keeps auto deploy on because the app delivers the push events
