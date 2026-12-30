# Email Builder (web app)

Static web app (no build step) that assembles client email HTML from per-client themes.

Live at https://loademail.goodmancampaigns.com (GitHub Pages from `main`; the `CNAME` file holds the domain, DNS is a CNAME for `loademail` pointing to `goodman-campaigns.github.io` at Squarespace Domains).

## What's here
- `index.html`, `app.js` - the builder UI.
- `engine.js` - template/theme rendering engine.
- `auth.js` - the Google sign-in screen shown before the builder, client settings and the template page, and the one Supabase connection they share.
- `templates.html`, `templates.js`, `store.js` - the "New template" page (see below).
- `roster.js` - who drafts and approves each client, read from tuesday, for the picker tabs.
- `tplgen/` - a copy of the template generator that page runs in the browser.
- `admin.html`, `admin.js` - client settings / theme admin.
- `clients/<id>/` - per-client `config.json` + theme/template HTML; `clients/index.json` lists them. A second template (such as a non-fundraising one) is listed under `templates` in `config.json`; for NGP clients it is a second theme (`clients/dubuclet/theme-nonfundraising.html`). A client folder can also hold a picture its theme links to (`clients/jacobson/headshot.png`).
- `clients/status.json` - picker badges: `approved` ids get a green check; every other client with a template shows as needs review (greyed, still usable). Clients with no template come from tuesday and show with a red x; don't list them here.

## The client picker
The list is tuesday's board (`roster.js` reads the `records` table in the shared Supabase project; nothing about staff or
clients is kept in this repo for it). The signed-in Google address is matched to tuesday's Staff. It is read each time the
page opens (a few KB, well under a second).

- Which CRM a client is on (Switchboard, NGP, Mailchimp) is tuesday's setting. If it differs from the template's, the
  builder warns.
- A client added in tuesday shows up greyed until it has a template; clicking it opens the template page.
- **My Clients | My Approvals | All.** My Clients: you are drafter, approver or partner. My Approvals: you are approver.
  Each is hidden for someone who has none. The page opens on the tab used last time (My Clients the first time).
- **Recent** shows the last three clients picked in this browser, newest first; everything else is A to Z.
- **Hide inactive** (on by default): inactive means no approved template, so a red x or a yellow triangle. The tabs
  show only green clients; the switch shows the rest. Search and Recent still find any client.
- A client that is not on tuesday does not show at all.
- Names are matched ignoring accents, punctuation and anything in brackets, so keep the builder's client name the same as
  tuesday's.
- Search looks at every client, whichever tab is open. An account that is not on tuesday's Staff sees the built clients
  in one list.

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

## Templates made in the builder
`templates.html` (a greyed client in the picker, or "New template" in the template menu) takes a client's links, colors and
footer wording, shows a live preview in any of the footer layouts, and saves the result. Saved templates appear in that
client's template menu; a new client appears in the picker as needs review. Until the required fields are filled, the
preview shows "This is the heading", "This is the bio" and stand-in pictures (`img/stand-in-*.svg`) where content goes. NGP clients also need the theme code saved in
NGP ("Copy code"). Mailchimp templates use `*|FNAME|*` and `*|UNSUB|*`; the saved-template table records them as `sb`
(whole email) and keeps `mailchimp` in the template's own settings.

- Storage is table `email_templates` in the same Supabase project as the image library. Run `supabase/templates.sql` once
  (SQL Editor). Until then the page previews and copies code but cannot save. Only goodmancampaigns.com accounts can read or
  change saved templates.
- The layouts come from `tplgen/`, copied from `Goodman-Campaigns/email-template-generator`. Change them there, then run
  `py sync_to_web_app.py <path to this repo>`. This repo is public, so `facts.json` is never copied.
- The page loads Python (Pyodide) from jsDelivr, so the first preview takes a few seconds.

## Editing existing templates
"Edit template" (template menu) or "Edit" on the template page changes a template's wording, links, pictures, amounts and
colors in place; the layout stays. The files in `clients/<id>/` are not rewritten: the changes are saved in
`email_templates` and `edits.js` re-applies them on top of the current file each time the builder loads. Changes to a
client's default template carry over to its other templates. "Restore original" removes them. A text change is matched on
the original wording, so if someone rewords that line in the file, the saved change stops applying.

## Sign-in
The pages ask for a goodmancampaigns.com Google account first. This keeps casual visitors out; it does not hide the files in
this public repository. If the sign-in library cannot be loaded, the pages open anyway.

## Shared image library
`library.js` keeps picture links per client so they can be reused. Only links are stored, in table `email_images` of the
`tuesday` Supabase project (ref `actcnjaalhiweabhtsgh`, owned by archive@goodmancampaigns.com). Set up with
`supabase/images.sql` (SQL Editor, run once), and `https://loademail.goodmancampaigns.com/signin.html` must be listed under
Supabase Authentication > URL Configuration > Redirect URLs. Adding or removing pictures needs the goodmancampaigns.com
Google sign-in (the same one tuesday uses). The key in `library.js` is the
public one. Without the table the library does not show and the builder works as before.

## Change log

`CHANGELOG.md` is what the **Change Log** button shows (`changelog.js`). Add a plain-words bullet under today's date with
every push that changes what staff can do in the builder. New or restyled client templates are not listed.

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
