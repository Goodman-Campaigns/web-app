# Email Builder (web app)

Static web app (no build step) that assembles client email HTML from per-client themes.

Live at https://loademail.goodmancampaigns.com (GitHub Pages from `main`; the `CNAME` file holds the domain, DNS is a CNAME for `loademail` pointing to `goodman-campaigns.github.io` at Squarespace Domains).

## What's here
- `index.html`, `app.js` - the builder UI.
- `engine.js` - template/theme rendering engine.
- `admin.html`, `admin.js` - client settings / theme admin.
- `clients/<id>/` - per-client `config.json` + theme/template HTML; `clients/index.json` lists them. A client folder can also hold a picture its theme links to (`clients/jacobson/headshot.png`).
- `clients/status.json` - picker badges. `approved` ids get a green check; every other client with a template shows as needs review (greyed, still usable); `missing` lists clients with no template yet (greyed, not clickable; they appear only under the No Template pill, or when you search). A missing client needs just a `name`; `platform` is optional. Edit this file when a client changes category.

## Editing a client's template
Everything the builder uses for a client is in `clients/<id>/`, so anyone with write access to this repo can edit it:

- `config.json`: name, platform (`sb` = Switchboard, `ngp` = NGP VAN / EveryAction), default donation page, button colors, plain-text footer, and `maxContribution` (the most one person can give; personalized ask amounts are capped at it and a draft that asks for more gets a warning; blank = no limit). The settings page (`admin.html`) edits these fields and saves them as commits.
- `template.html` (Switchboard) or `theme.html` (NGP): the email shell: logo header, footer box, paid-for line. Words in `%%CAPS%%` (`%%BODY%%`, `%%ASKS%%`, `%%PAGE%%`, `%%FPAGE|amount=25%%`) are filled in by the engine; keep them. The footer box sits between `<!--{FOOTERBOX}-->` and `<!--{/FOOTERBOX}-->` and the logo header between `<!--{HEADER}-->` and `<!--{/HEADER}-->`.
- Edit on a branch and open a PR; each merge to `main` publishes the site within a minute or two.

Rules that apply to every template:
- Paid-for lines are ALL CAPS.
- Footer buttons may autofill an amount (`?amount=25`) but must not use `express_lane`; express lane is only allowed in the body, where the ActBlue Express disclaimer is shown.
- ActBlue links are bare donate-page URLs; the builder adds the refcode.

To make a brand-new Switchboard client from scratch (colors, bio, footer layout), use the private repo `Goodman-Campaigns/email-template-generator`; its README walks through it.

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
