# Editorial API deployment and verification checklist

This checklist is for the parent/guardian-managed setup. It does not require Cloudflare Zero Trust or a paid access product. Do not enter payment details just to follow this implementation; if Cloudflare presents a billing step, stop and review the account options with the account owner.

## Before deployment

- [ ] Create a Google OAuth 2.0 Web application client in the guardian-managed Google Cloud project.
- [ ] Add the exact Pages origin to **Authorised JavaScript origins**. For production this is `https://the-why-behind-us.pages.dev`.
- [ ] Copy the client ID into `admin/config.js` as `window.TWBU_GOOGLE_CLIENT_ID`.
- [ ] Set `window.TWBU_API_BASE` in `admin/config.js` to the exact deployed Worker origin (scheme + host, no trailing slash).
- [ ] Create the `twbu-editorial-api` Worker from `worker/src/index.js`.
- [ ] Bind the existing D1 database as `DB`; do not recreate or reset the database.
- [ ] Configure Worker values `GOOGLE_CLIENT_ID`, `EDITOR_EMAIL`, and `PUBLIC_SITE_ORIGIN`.
- [ ] If testing from a branch preview, add only that exact preview origin to `ADMIN_ALLOWED_ORIGINS`. Remove it after testing if no longer needed.
- [ ] Keep the authorised email and all account credentials out of the Git repository.

## Authentication checks

- [ ] Open `/admin/`; the public homepage should not show a login link or login prompt.
- [ ] With blank browser configuration, the admin page should show setup pending and must not make admin API calls.
- [ ] Sign in with the authorised Google account; the dashboard should load categories and publications.
- [ ] Sign in with a different Google account; the API must reject it with HTTP 401.
- [ ] Send a request with no bearer token; the API must reject it with HTTP 401.
- [ ] Sign out; the dashboard should be hidden and a new sign-in should be required.
- [ ] Reload the page; the user should need to sign in again because the ID token is not persisted.

## Publishing checks

- [ ] Create a draft article and confirm it appears in the admin publication list.
- [ ] Edit the draft and confirm the saved title, introduction, body and category persist.
- [ ] Publish the article and confirm it appears in `GET /api/publications`.
- [ ] Unpublish the article and confirm it no longer appears in the public API.
- [ ] Confirm the existing public website still behaves as before; it is not yet wired to the new API.

## Current scope

The first release supports web articles only. PDF upload, browser viewing/download, and public-site API integration are deliberately postponed. Do not mark deployment or authentication as complete until the checks above have actually passed.
