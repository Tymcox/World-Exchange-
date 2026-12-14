# WORLD OF EXCHANGE API

Initial Cloudflare Worker API for account registration, login, logout, and current-session lookup.

## Included endpoints

- `GET /api/health` — service health check.
- `POST /api/auth/register` — creates an account and a pending-verification session.
- `POST /api/auth/login` — verifies a password and creates a session.
- `POST /api/auth/logout` — revokes the current session.
- `GET /api/auth/me` — returns the current user or `user: null`.

## Current test environment\n\n- Cloudflare Worker: `world-exchange-api-test`\n- D1 database: `world-exchange-test`\n- Initial schema migration `0001_initial_schema.sql` has been applied to that database.\n- The Worker is deployed with a D1 binding named `DB` and a Cloudflare secret named `PASSWORD_PEPPER`.\n- The Pages project `world-of-exchange` has a service binding named `WOE_API` pointing to this Worker.\n- The Pages project still needs a successful deployment and end-to-end browser verification.\n\n## D1 setup

1. Create a D1 database named `world-of-exchange-db` in the intended Cloudflare account.
2. Copy its database ID into `worker/wrangler.toml`.
3. From the `worker` directory, apply the migration with `npx wrangler d1 migrations apply world-of-exchange-db`.
4. Configure a strong random secret: `npx wrangler secret put PASSWORD_PEPPER`.
5. Deploy only after reviewing the account, database ID, environment, and secret configuration.

Do not commit real secrets or production database identifiers.

## Security notes and current limits

- Passwords are processed with PBKDF2-HMAC-SHA-256 (310,000 iterations), a unique random salt, and a server-side pepper.
- Session tokens are random, stored only as SHA-256 hashes, and sent in Secure, HttpOnly, SameSite=Lax cookies.
- Authentication attempts are rate-limited by a keyed pseudonymous IP-and-email bucket.
- Mutating browser requests with an Origin header must match the API origin.
- New accounts start as `pending` in the existing marketplace user schema. Email delivery and verification-token flow are not implemented yet. Do not enable bidding, seller payouts, or other sensitive actions until email and any required identity verification are complete.
- This is an initial implementation foundation, not a security-audited production authentication service. Add automated tests, account recovery, email verification, MFA for privileged accounts, session cleanup, and production monitoring before public launch.
- Configure a restrictive Content Security Policy and HTTPS-only deployment at the hosting layer.
