# Editorial API (guardian-managed deployment)

This Worker is the first backend layer for the TWBU editorial dashboard. It is not live until the Cloudflare resources and access policies below are configured.

## Resources required

- Cloudflare Worker: `twbu-editorial-api`
- D1 database: `twbu-publications`, initial migration in `migrations/0001_initial.sql`
- R2 bucket: `twbu-publication-files`
- Cloudflare Access application and policy for the admin dashboard and API

Cloudflare account creation, deployment and billing must be handled by a parent/guardian.

## Required Worker bindings and settings

Copy `wrangler.toml.example` to `wrangler.toml` in the guardian-managed deployment environment, then replace the D1 database ID. Do not commit the real config if it contains account-specific identifiers.

Bindings:
- `DB`: D1 database
- `PUBLICATION_FILES`: R2 bucket

Settings:
- `PUBLIC_SITE_ORIGIN`: exact public site origin, with no trailing slash
- `ACCESS_TEAM_DOMAIN`: Cloudflare Access team issuer, e.g. `https://your-team.cloudflareaccess.com`
- `ACCESS_AUD`: audience tag for the protected API Access application
- `EDITOR_EMAIL`: the single authorised editor email

Keep account-specific values and credentials out of Git. Configure sensitive values as Worker secrets where supported.

## Access policy

Create an Access application for the admin dashboard path and a protected application for the API hostname/path. Allow only the one editor email. No public registration or broad email-domain rule.

The Worker independently verifies the Cloudflare Access JWT signature, issuer, audience, expiry and exact editor email on every `/api/admin/*` request. Do not replace this check with a client-side password or a hidden dashboard link.

The static `/admin/` page is currently only an interface. It is not private until the Access application is configured to protect that path. The API is not usable until its protected hostname, bindings and environment values are configured.

## API foundation

- `GET /api/admin/categories`
- `GET /api/admin/publications`
- `POST /api/admin/publications` creates a draft
- `PATCH /api/admin/publications/:id` edits a publication and changes its status
- `POST /api/admin/uploads/pdf` accepts a PDF up to 20 MB and stores it in R2
- `GET /api/publications` lists published publication metadata
- `GET /api/publications/:slug` returns a published article

The public PDF viewing/download route is intentionally not included yet; that is reserved for the final website integration stage.

## Current limitations

The dashboard UI is not yet wired to these endpoints. PDF uploads are stored in R2 but the UI flow for attaching them to a publication is still to be implemented. Rich-text editing, live public-site rendering, PDF viewing/download, and deployment verification remain future steps. Paper 001 and the existing public site files have not been changed.
