"""The email builder's "New template" page runs this in the browser (Pyodide): one form in, one builder template out.

It drives the same build_sb.build() / add_client.convert() used from the command line, so a template made in the
browser is laid out exactly like one made here. Nothing here reads facts.json: the form supplies every fact.
Run  py web.py  to build every layout with made-up facts (a smoke test).
"""
import json
import pathlib
import re

import add_client
import build_sb
import looks
import sb_nonfundraising

# layout name in the form -> the CFG keys that produce it
STRUCTURES = {
    'classic': {},
    'side': {'footer': 'aside'},
    'framed': {'footer': 'framed'},
    'amounts': {'footer': 'matched'},
    'badge': {'footer': 'badge'},
    'medallion': {'footer': 'medallion'},
    'calm': {'look': 'cool'},
    'banner': {'look': 'cool', 'card': 'banner'},
    'rally': {'look': 'cool', 'card': 'rally'},
    'sticker': {'look': 'sticker'},
    'postcard': {'footer': 'postcard'},
    'bluewave': {'footer': 'bluewave'},
    'chicagoflag': {'footer': 'chicagoflag'},
}
PHOTO_ON_TOP = ('postcard', 'bluewave')     # a wide photo across the top of the box (`footer_image`)
NEEDS_PHOTO = PHOTO_ON_TOP + ('medallion', 'chicagoflag')
# build() skips its "no Berman text left over" check for this id; a real client in Racine would trip it
BUILD_ID = 'berman'


def esc(text):
    return str(text or '').replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;').strip()


def paragraphs(text):
    return [' '.join(p.split()) for p in re.split(r'\n\s*\n', str(text or '').replace('\r', '')) if p.strip()]


def lines(text):
    return [l.strip() for l in str(text or '').replace('\r', '').split('\n') if l.strip()]


def facts_for(form, safe):
    """The facts dict the generator reads. safe=esc for the HTML build, safe=str.strip for the config."""
    v = form['f']
    ngp = form['platform'] == 'ngp'
    f = {
        'org': safe(v.get('org') or form['name']), 'page': v['page'].strip().split('?')[0], 'logo': v['logo'].strip(),
        'headshot': (v.get('headshot') or '').strip(), 'signoff': safe(v.get('signoff') or form['name']),
        'head': safe(v.get('head') or ''), 'bio': [safe(p) for p in paragraphs(v.get('bio'))],
        'mail_intro': safe(v.get('mail_intro') or ''), 'address': [safe(a) for a in lines(v.get('address'))],
        'paid_for': '<br />'.join(safe(a) for a in lines(v.get('paid_for'))),
        'unsub_text': safe(v.get('unsub_text') or 'To unsubscribe from future communications, please click'),
        'top_unsub': safe(v.get('top_unsub') or ('' if ngp else 'To unsubscribe from future communications, please click')),
        'website': (v.get('website') or '').strip(),
    }
    if ngp:
        f['platform'] = 'ngp'
    if form['structure'] in PHOTO_ON_TOP:
        f['footer_image'] = f['headshot']
    f['amounts'] = [int(a) for a in re.findall(r'\d+', v.get('amounts') or '')] or [15, 35, 50]
    f['monthly'] = safe(v.get('monthly') or 'Donate monthly') + ' &rarr;'
    if v.get('emphasis') and not form.get('nonfundraising'):
        f['emphasis'] = safe(v['emphasis'])
    if form['structure'] == 'rally':
        points = [(safe(p.split(':', 1)[0]), safe(p.split(':', 1)[1] if ':' in p else '')) for p in lines(v.get('rally_points'))]
        f['rally'] = {'title': safe(v.get('rally_title')), 'name': [safe(a) for a in lines(v.get('rally_name') or form['name'])],
                      'head': [safe(a) for a in lines(v.get('rally_head') or v.get('head'))], 'points': points}
    return f


def cfg_for(form):
    v = form['c']
    accent = v['accent']
    second = v.get('second') or ''
    pop = v.get('pop') or second or accent
    c = dict(STRUCTURES[form['structure']], accent=accent, link='#1F5FBF', logo_w=int(v.get('logo_w') or 260),
             head=esc(form['f'].get('head')))
    if second:
        c['edge'] = second
        if form['structure'] != 'badge':   # the badge box has a header band, not a thin rule
            c['footer_rule'] = second
        if form['structure'] in ('framed', 'medallion', 'postcard', 'bluewave', 'chicagoflag'):   # only these layouts take a box edge color
            c['box_edge'] = second
        if form['structure'] == 'side':
            c['stripe'] = second
    if c.get('look'):
        sky = second or build_sb.mix(accent, '#FFFFFF', 0.45)
        c.update(sky=sky, pop=pop, tint=build_sb.mix(sky, '#FFFFFF', 0.88), panel=build_sb.mix(sky, '#FFFFFF', 0.84),
                 hot=pop, deep=build_sb.mix(pop, '#000000', 0.22))
        c.pop('edge', None)
        if form['structure'] == 'sticker' and form['f'].get('headshot'):
            c.update(photo=True, no_mark=True)
    if form['platform'] == 'ngp' and not (form['f'].get('top_unsub') or '').strip():
        c['no_top_strip'] = True
    if v.get('wide_photo'):
        c['portrait'] = (240, 16)
    return c


CHARCOAL = '#12171C'   # the page in dark mode


def contrast(one, two):
    def light(colour):
        parts = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        r, g, b = [p / 12.92 if p <= 0.04045 else ((p + 0.055) / 1.055) ** 2.4 for p in parts]
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    a, b = sorted((light(one), light(two)), reverse=True)
    return (a + 0.05) / (b + 0.05)


def shade(colour, floor, under=CHARCOAL, to='#FFFFFF'):
    """The same colour, moved toward `to` until it stands out from `under` by at least `floor`."""
    out, t = colour, 0.0
    while contrast(out, under) < floor and t < 0.95:
        t += 0.05
        out = build_sb.mix(colour, to, t)
    return out


def dark_blocks(html, change):
    """Runs `change` over the dark-mode rules only: the prefers-color-scheme blocks and the Outlook.com lines."""
    out, at = [], 0
    for m in re.finditer(r'@media \(prefers-color-scheme: dark\)\s*\{', html):
        depth, i = 1, m.end()
        while depth and i < len(html):
            depth += {'{': 1, '}': -1}.get(html[i], 0)
            i += 1
        out += [html[at:m.end()], change(html[m.end():i])]
        at = i
    out.append(html[at:])
    return re.sub(r'(?m)^\s*\[data-ogs[cb]\][^\n]*$', lambda m: change(m.group(0)), ''.join(out))


def brand_dark(html, accent, second, pop):
    """Dark mode in the client's own colours. The card looks were drawn for blue clients and go navy and royal in the
    dark; and a dark second colour disappears on charcoal. Light mode is not touched."""
    card = build_sb.mix('#1A1F26', accent, 0.22)
    fill = shade(shade(accent, 2.5), 4.5, under='#FFFFFF', to='#000000')   # seen on charcoal, white text readable on it
    bright = shade(second or accent, 3.0)
    swaps = {looks.DARK_CARD: card, looks.RALLY_DARK: card, looks.S_DARK_CARD: card, looks.DARK_ROYAL: fill,
             looks.DARK_BTN: fill, '#2C4A78': build_sb.mix(card, '#FFFFFF', 0.2), '#2C4A66': build_sb.mix(card, '#FFFFFF', 0.2),
             looks.S_DARK_MARK: build_sb.mix(card, '#FFFFFF', 0.1), looks.S_DARK_LINE: bright,
             looks.S_DARK_SHADOW: build_sb.mix(bright, '#000000', 0.35), '#1F6FA8': fill}
    dim = [c for c in dict.fromkeys((second, pop)) if c and c.lower() != accent.lower() and contrast(c, CHARCOAL) < 2.5]
    swaps.update({c: shade(c, 3.0) for c in dim})
    pattern = re.compile('|'.join(map(re.escape, swaps)), re.I)
    by_lower = {k.lower(): v for k, v in swaps.items()}
    html = dark_blocks(html, lambda css: pattern.sub(lambda m: by_lower[m.group(0).lower()], css))
    rules = []                                                              # places no dark rule reaches
    for c in dim:
        to = swaps[c]
        rules += [f'[style*="background-color:{c}"] {{ background-color:{to} !important; }}',
                  f'[style*="solid {c}"] {{ border-bottom-color:{to} !important; }}',
                  f'[style*=";color:{c}"], [style^="color:{c}"] {{ color:{to} !important; }}']
    if rules:
        css = '\t@media (prefers-color-scheme: dark) {\n' + ''.join(f'\t\t{r}\n' for r in rules) + '\t}\n\t</style>'
        k = html.rfind('</style>')
        html = html[:k] + css + html[k + len('</style>'):]
    return html


def to_mailchimp(html, cfg):
    """Same whole-email template as Switchboard, with Mailchimp's merge tags. *|UNSUB|* has to stay a real link."""
    cfg.update(platform='mailchimp', merge={'firstName': '*|FNAME|*', 'firstNameSubject': '*|FNAME|*', 'ask': None})
    cfg.pop('prevGiftField', None)
    if cfg.get('plainFooter'):
        cfg['plainFooter'] = cfg['plainFooter'].replace('{{ sb_unsubscribe }}', '*|UNSUB|*')
    return html.replace('{{ sb_unsubscribe }}', '*|UNSUB|*')


def build(form):
    """Returns (html, config dict). html is template.html for Switchboard and Mailchimp, theme.html (the NGP theme) for NGP."""
    for key in ('page', 'logo', 'bio', 'paid_for'):
        assert str(form['f'].get(key) or '').strip(), 'Fill in: ' + key.replace('_', ' ')
    if form.get('nonfundraising'):
        assert (form['f'].get('website') or '').strip(), 'Fill in: website'
    if form['structure'] in NEEDS_PHOTO:
        assert (form['f'].get('headshot') or '').strip(), 'Fill in: photo link'
    f, c = facts_for(form, esc), cfg_for(form)
    build_sb.FACTS[BUILD_ID], build_sb.CFG[BUILD_ID] = f, c
    build_sb.ART['steth'] = (form['f'].get('badge_icon') or '').strip()
    build_sb.build(BUILD_ID)
    src = (build_sb.BASE / 'out' / BUILD_ID / f'{BUILD_ID}_sb_template.html').read_text(encoding='utf-8')
    src = re.sub(r'<img alt="" src=""[^>]*>', '', src)   # badge layout without an icon
    t = add_client.convert(src, f['page'])
    if form.get('nonfundraising'):
        t = sb_nonfundraising.make(t, f['website'])
    if form['platform'] == 'ngp':
        t = add_client.to_ngp(t, f, c)

    raw = facts_for(form, lambda s: str(s or '').strip())
    raw['paid_for'] = ' '.join(lines(form['f'].get('paid_for')))
    cfg = add_client.make_config(form['cid'], form['name'], form['likeConfig'], raw, c)
    for key in ('templates',):
        cfg.pop(key, None)
    cfg.update(tokens={}, typos={}, snippets={})
    if c.get('look'):
        cfg['style'].update(btnEdge=c['sky'], ghostEdge=c['sky'], rule=c['pop'])
    if form.get('nonfundraising') and cfg.get('plainFooter'):
        cfg['plainFooter'] = sb_nonfundraising.plain_footer(cfg['plainFooter'])
    if form['platform'] == 'mailchimp':
        t = to_mailchimp(t, cfg)
    return brand_dark(t, form['c']['accent'], form['c'].get('second') or '', form['c'].get('pop') or ''), cfg


def build_json(form_json):
    html, cfg = build(json.loads(form_json))
    return json.dumps({'html': html, 'config': cfg})


if __name__ == '__main__':
    import sys
    web = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).parent.parent / 'web-app')
    sample = {'org': 'Friends of Sample & Co', 'page': 'https://secure.actblue.com/donate/sample-email',
              'website': 'https://www.example.org', 'logo': 'https://example.org/logo.png',
              'headshot': 'https://example.org/photo.png', 'head': 'Support Sam', 'signoff': 'Sam Sample',
              'bio': 'Sam grew up in Racine.\n\nSam "gets" it.', 'mail_intro': 'Prefer to donate via mail?',
              'address': 'Friends of Sample\nPO Box 1\nTown, WI 53000', 'paid_for': 'Paid for by Friends of Sample',
              'rally_title': 'SENATOR', 'rally_name': 'SAM\nSAMPLE', 'rally_head': 'Fighting for\nus',
              'rally_points': 'Point one: text\nPoint two: more text'}
    likes = {p: (web / 'clients' / l / 'config.json').read_text(encoding='utf-8') for p, l in (('sb', 'matt'), ('ngp', 'kdh'), ('mailchimp', 'matt'))}
    failed = 0
    for platform in ('sb', 'ngp', 'mailchimp'):
        for name in STRUCTURES:
            for nonfund in (False, True):
                form = {'cid': 'sample', 'name': 'Sam Sample', 'platform': platform, 'structure': name, 'nonfundraising': nonfund,
                        'f': sample, 'c': {'accent': '#1C3764', 'second': '#4FB5E6', 'pop': '#E86624'}, 'likeConfig': likes[platform]}
                try:
                    html, cfg = build(form)
                    # sb and mailchimp templates keep %%PAGE%% tokens, which the builder fills; an NGP theme carries the real link
                    if platform == 'ngp':
                        assert ('actblue.com' in html) == (not nonfund), 'donation link check'
                    else:
                        assert ('%%PAGE' in html or '%%FPAGE' in html) == (not nonfund), 'donation link tokens'
                    if platform == 'mailchimp':
                        assert 'href="*|UNSUB|*"' in html and 'sb_' not in html and '{%' not in html, 'Mailchimp tags'
                        assert 'sb_' not in json.dumps(cfg['merge']) + cfg.get('plainFooter', ''), 'Mailchimp config'
                    print('ok  ', platform, name, 'nonfundraising' if nonfund else '', len(html))
                except Exception as e:
                    failed += 1
                    print('FAIL', platform, name, 'nonfundraising' if nonfund else '', type(e).__name__, str(e)[:200])
    print(failed, 'failed')
