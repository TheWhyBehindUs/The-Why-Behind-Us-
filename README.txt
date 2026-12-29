THE WHY BEHIND US — WEBSITE REDESIGN PACKAGE

CONTENTS
- index.html: public homepage
- style.css: visual styling and responsive layout
- script.js: small interface behaviours
- papers.js: paper listing, search, and category filters
- papers/: existing web paper pages
- assets/images/logo-option-2.webp: selected Option 2 monogram logo

LOGO IMPLEMENTATION
The selected square logo is displayed in a circular frame on the homepage.
The image itself remains square; CSS clips it with border-radius: 50% and
object-fit: cover. The same asset can be reused in other circular placements.

LOCAL PREVIEW
Open index.html in a browser. An internet connection is needed for the hosted
Google Fonts and any externally linked services.

GITHUB UPLOAD
Upload the contents of this folder (not the outer folder itself) to the
website-redesign branch. Preserve the folder structure, including papers/ and
assets/images/.

IMPORTANT
This package is the static website redesign only. The private publishing
admin dashboard, Cloudflare Worker/API, D1 database, R2 storage, and custom
per-paper analytics are not included in this package and remain a separate
implementation stage.
