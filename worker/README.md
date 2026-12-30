# Editorial API (guardian-managed deployment)

This Worker is the first backend layer for the TWBU editorial dashboard. The Google sign-in interface and API token verification are implemented in this branch, but the service is not live until the guardian-managed Google OAuth and Cloudflare configuration is completed.

## Resources required

- Cloudflare Worker: `twbu-editorial-api`
- D1 database: `twbu-publications`, initial migration in `migrations/0001_initial.sql`
- Google OAuth 2.0 Web application client ID (guardian-managed Google Cloud setup)

Cloudflare account creation, deployment and billing must be handled by a parent/guardian.

## Required Worker bindings and settings

Copy `wrangler.toml.example` to `wrangler.toml` in the guardian-managed deployment environment, then replace the D1 database ID. Do not commit the real config if it contains account-specific identifiers.

Bindings:
- `DB`: D1 database

Settings:
- `PUBLIC_SITE_ORIGIN`: exact public site origin, with no trailing slash
- `GOOGLE_CLIENT_ID`: OAuth 2.0 Web application client ID
- `EDITOR_EMAIL`: the one authorised Google account email

Keep account-specific values and credentials out of Git. Configure sensitive values as Worker secrets where supported.

## Authentication

Create a Google OAuth 2.0 Web application client in the guardian-managed Google Cloud project. Add the exact deployed Pages origin (for example, `https://the-why-behind-us.pages.dev`) as an authorised JavaScript origin. No redirect URI is needed for the Google Identity Services ID-token button flow.

Set the same client ID in `admin/config.js` as `window.TWBU_GOOGLE_CLIENT_ID` and in the Worker as `GOOGLE_CLIENT_ID`. Set `window.TWBU_API_BASE` in `admin/config.js` to the deployed Worker origin. Set `EDITOR_EMAIL` in the Worker to the one authorised Google account.

The browser sends Google's signed ID token as a bearer token. The Worker independently verifies its Google signature, issuer, audience, expiry, verified-email claim and exact email match on every `/api/admin/*` request. The token is held in page memory only and is not written to local storage. The public homepage has no login prompt; the sign-in screen exists only at `/admin/`.

Do not deploy or expose the admin API until the Google OAuth client, Worker settings, D1 binding and CORS origin are configured. Account setup and deployment must be handled by a parent/guardian.

## API foundation

- `GET /api/admin/categories`
- `GET /api/admin/publications`
- `POST /api/admin/publications` creates a draft
- `PATCH /api/admin/publications/:id` edits a publication and changes its status
- `GET /api/publications` lists published publication metadata
- `GET /api/publications/:slug` returns a published article

PDF uploads are temporarily postponed; the first release supports web articles only.

## Current limitations

The dashboard UI now sends Google ID tokens to the protected admin endpoints. PDF uploads, live public-site rendering, PDF viewing/download, and deployment verification remain future steps. The editor currently uses a textarea with basic Markdown controls, not a full rich-text editor. Paper 001 and the existing public site files have not been changed.
