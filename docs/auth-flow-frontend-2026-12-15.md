# WORLD OF EXCHANGE — account access frontend

Branch: `feature/auth-flow-frontend`
Date: 2026-12-15
Status: implemented on a feature branch; not merged or deployed to production.

## Changes

- Replaced the two header placeholder buttons with real sign-in and create-account controls.
- Added a responsive native dialog with login and registration forms.
- Connected login, registration, logout and current-session lookup to the existing Worker endpoints.
- Added visible pending-account messaging. The current backend creates accounts as `pending`; the UI explicitly says that trading and bidding are unavailable until activation.
- Added a Cloudflare Pages Function at `functions/api/auth/[[path]].js` to proxy auth endpoints through the environment-specific `WOE_API` service binding on the same origin as the website.
- The proxy allows only the four expected auth paths and GET/POST methods, rejects cross-origin state-changing requests, rewrites Origin only after validating the browser Origin against the Pages site, and forwards session cookies from the Worker.
- Added responsive dialog styling.

## Why the same-origin proxy

The browser site and Worker have different origins. Direct browser calls would require a CORS policy and would complicate session cookies. The Pages Function keeps the browser request same-origin and lets the Worker retain its existing origin check. The proxy does not expose secrets and does not broaden the Worker CORS policy.

## Known limitations

- Email verification is not implemented. Registration creates a pending account; no verification email is sent.
- The current Worker permits a pending user to log in and returns their pending status. This UI makes that status visible but does not grant trading access.
- There is no password reset or account recovery flow.
- The proxy uses the `WOE_API` service binding. Preview and production must be configured to point at their respective API Workers before rollout.
- The website still displays demonstration listing cards. This change does not add real listing creation or auction trading.
- No live registration was submitted and no database records were created during implementation.

## Validation performed

- Re-read all changed files from the feature branch.
- Checked JavaScript parse syntax for `app.js` and the Pages Function handler.
- No browser end-to-end test, Pages preview deployment, or production deployment has yet been confirmed.

## Next implementation steps

1. Deploy this branch as a Pages preview and verify the proxy route and cookie behavior.
2. Add email verification delivery and activation workflow, including expiring one-time tokens and resend limits.
3. Add password reset and session revocation controls.
4. Only after tests pass, merge and deploy the reviewed account flow.
