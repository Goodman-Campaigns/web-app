# Email Builder (web app)

Static web app (no build step) that assembles client email HTML from per-client themes.

Live at https://loademail.goodmancampaigns.com (GitHub Pages from `main`; the `CNAME` file holds the domain, DNS is a CNAME for `loademail` pointing to `goodman-campaigns.github.io` at Squarespace Domains).

## What's here
- `index.html`, `app.js` - the builder UI.
- `engine.js` - template/theme rendering engine.
- `admin.html`, `admin.js` - client settings / theme admin.
- `clients/<id>/` - per-client `config.json` + theme/template HTML; `clients/index.json` lists them.
- `clients/status.json` - picker badges. `approved` ids get a green check; every other client with a template shows as needs review (greyed, still usable); `missing` lists clients with no template yet (greyed, not clickable). Edit this file when a client changes category.

## Shared image library
`library.js` keeps picture links per client so they can be reused. Only links are stored, in table `email_images` of the
`tuesday` Supabase project (ref `actcnjaalhiweabhtsgh`, owned by archive@goodmancampaigns.com). Set up with
`supabase/images.sql` (SQL Editor, run once), and `https://loademail.goodmancampaigns.com/signin.html` must be listed under
Supabase Authentication > URL Configuration > Redirect URLs. Anyone using the builder sees saved pictures; adding or
removing needs a goodmancampaigns.com Google sign-in (the same Google sign-in tuesday uses). The key in `library.js` is the
public one. Without the table the library does not show and the builder works as before.

## Running it
No build step. Serve the folder with any static web server, for example:

```bash
python3 -m http.server 8000
```

then open http://localhost:8000 (builder) or http://localhost:8000/admin.html (admin). Opening the files directly with `file://` won't work, because the pages fetch `clients/*.json`.

## Publishing client settings from the admin page
The admin page saves changes as commits to `Goodman-Campaigns/web-app` (branch `main`) through the GitHub API. Each person needs a GitHub fine-grained token with **Contents: read and write** on this repo; the admin page stores it in that browser's local storage only.

## Notes
No secrets or build tooling. Original repo: JacobGC22/email-builder (this is a clean export of the current commit, without git history).
