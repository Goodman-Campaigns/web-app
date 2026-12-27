"""Build Switchboard email templates for Goodman clients.

Starts from the finished Berman Switchboard template (_base/berman_base_template.html)
and swaps in each client's brand color, logo, footer image, footer wording, address, paid-for
line and unsubscribe wording. Client facts come from facts.json (pulled from each org's recent
Switchboard sends); per-client design choices live in CFG below.

Usage:  py build_sb.py            # build every client
        py build_sb.py kam matt   # build some
Writes  out/<client>/<client>_sb_template.html, <client>_sb_components.html, <client>_preview.html
"""
import re, json, sys, pathlib
import footer_styles
import caps
import looks
ART = {'steth': 'https://sbpbc-media.s3.amazonaws.com/public/o-26093/steth.png'}  # badge footer icon, uploaded to Switchboard's media library (source image made by berman/make_art.py)

BASE = pathlib.Path(__file__).parent
FACTS = json.load(open(BASE / 'facts.json', encoding='utf-8'))
# frozen copy of the original Berman template: the source every client is built from
TPL = (BASE / '_base' / 'berman_base_template.html').read_text(encoding='utf-8')
COMP = (BASE / '_base' / 'berman_base_components.html').read_text(encoding='utf-8')

# Berman palette values inside the template, mapped to roles
B = dict(acc='#1C3764', edge='#112C54', panel='#EAF1F8', dlink='#8DB6E0', dbtn='#84B1D8', dedge='#5F8DB8')


def hx(c):
    c = c.lstrip('#'); return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def mix(c, other, t):
    a, b = hx(c), hx(other)
    return '#%02X%02X%02X' % tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


CFG = {
    'cavalier': dict(accent='#13294F', link='#1F5FBF', strip='Cavalier for Milwaukee', head='Stand with Cavalier', logo_w=190, footer='framed'),
    # royal blue from the logo (text, outlines, buttons); sky blue (strip, callouts, quote bar); orange = the check mark (button edges, rules)
    'mckinney': dict(accent='#0032A1', sky='#4FB5EE', pop='#FF8C5A', panel='#E4F3FC', dark_btn='#4FB5EE', strip='Donavan McKinney for Congress', head='Stand with Donavan', logo_w=240,
                     portrait=(240, 16), look='cool', card='rally', hot='#E8641F', deep='#B8470F'),
    'jodi': dict(accent='#024DA0', strip='Jodi for State Senate', head='Stand with Jodi', logo_w=320, footer='aside'),
    'kam': dict(accent='#061B53', link='#1F5FBF', look='sticker', photo=True, no_mark=True, sky='#10B0F8', tint='#E6F5FE', dark_btn='#8DB3E6', dark_ink='#0B1A3E', strip='Friends of Kam Buckner', head='Stand with Kam', logo_w=190),
    'halpin': dict(accent='#1F2A57', link='#1F5FBF', edge='#E86624', dark_btn='#9AA8E8', dark_ink='#141B39', footer='aside', stripe='#E86624', strip='Friends of Mike Halpin', head='Stand with Mike', logo_w=170),
    'mohdcc': dict(accent='#1C2F5F', link='#1F5FBF', edge='#2DB0DE', footer_rule='#2DB0DE', strip='the Missouri House Democrats', head='Support MO House Dems', logo_w=320, dark_btn='#3EC5F3'),
    'oscar': dict(accent='#48396F', dark_btn='#9A74E6', dark_ink='#150F2B', strip='Oscar for AZ House', head='Stand with Oscar', logo_w=210),
    'outvote': dict(accent='#2E004F', strip='OutVote', head='Support OutVote', logo_w=280),
    'sedgwick': dict(accent='#263152', footer='framed', logo_bottom=True, footer_logo_w=260, link='#1F5FBF', edge='#2AA8E1', footer_rule='#2AA8E1', dark_ink='#0B2236', strip='the Sedgwick County Democratic Party', head='Support Sedgwick County Democrats', logo_w=320, dark_btn='#2AA8E1'),
    'votpac': dict(accent='#072243', look='sticker', no_mark=True, sky='#3BA2E6', tint='#E8F4FD', dark_ink='#05162C', strip='Voters of Tomorrow PAC', head='Support Voters of Tomorrow', logo_w=190, dark_btn='#3BA2E6'),
    # NGP clients (theme.html, see add_client.py --platform ngp). navy + gold from the logo; gold is the button edge
    'nicole': dict(accent='#192B55', link='#1F5FBF', edge='#B69459', footer='framed', footer_rule='#B69459', dark_btn='#D4B97F', dark_ink='#1A1F33', strip='the Committee to Elect Nicole Cannizzaro', head='Support Nicole', logo_w=360, no_top_strip=True, box_edge='#B69459'),
    # purple from the yard-sign logo (the sign's coral border and star are not used as accents)
    'cassidy': dict(accent='#594288', link='#1F5FBF', look='cool', sky='#9C86D4', pop='#B8A5E8', panel='#F1EDF8', dark_btn='#B9A4EA', dark_ink='#1B1230', strip='Citizens for Cassidy', head='Join Team Cassidy', logo_w=240, portrait=(150, 16), no_top_strip=True, no_once=True, card='banner', dark_band='#4E3880',
                    card_bg='#F6F3FB', card_line='#E2DAF2', dark_card='#241D38', dark_line='#4A3B75', dark_royal='#8268C4', dark_fill='#7457BD'),
    'montana': dict(accent='#0C3471', link='#0C3471', edge='#5B9BD5', footer='postcard', box_edge='#5B9BD5', dark_btn='#BDE5FD', dark_ink='#06183A', strip='the Montana Democratic Party', head='Support Montana Democrats', logo_w=280, no_top_strip=True),
    'jacobson': dict(accent='#2F5291', link='#1F5FBF', edge='#4FB5E6', footer='medallion', box_edge='#4FB5E6', dark_btn='#8FB1EA', dark_ink='#0E1A33', strip='Friends of Jenna S Jacobson', head='Support Jenna', logo_w=280, no_top_strip=True),
    'dubuclet': dict(accent='#023D5B', link='#1F5FBF', edge='#F57E9B', footer='chicagoflag', box_edge='#F57E9B', dark_btn='#F7A1B6', dark_ink='#2A0A17', strip='Friends of Kim du Buclet', head='Join Our Team', logo_w=330, no_top_strip=True),
    'grassroots-dems-hq': dict(accent='#0067A5', link='#0067A5', edge='#2F9E55', footer='bluewave', box_edge='#2F9E55', dark_btn='#8FB8DE', dark_ink='#061A2E', strip='Grassroots Democrats HQ', head='Powering the Blue Wave', logo_w=150, no_top_strip=False),
    'matt': dict(accent='#243E83', strip='Matt for Denver', head='Stand with Matt', logo_w=320, footer='matched'),
    'berman': dict(accent='#1C3764', logo_w=260, dark_btn='#84B1D8', footer='badge'),
    'crowley': dict(accent='#2E3690', logo_w=300, dark_btn='#8AC2E4'),
    # accent = navy from the logo (text, outlines); fill = the light blue of the NJ shape in the logo (bars, solid buttons)
    'zwicker': dict(accent='#003E70', fill='#95CBEE', dark_btn='#95CBEE', panel='#E3F1FA', logo_w=240, footer='amounts'),
}
# footer-box heading, bio, mail intro and top unsubscribe line come from each client's own emails (facts.json, see footer_copy.py)


def palette(c):
    acc = c['accent']
    dbtn = c.get('dark_btn') or mix(acc, '#FFFFFF', 0.55)
    return dict(acc=acc, edge=mix(acc, '#000000', 0.35), panel=c.get('panel') or mix(acc, '#FFFFFF', 0.92),
                dlink=mix(dbtn, '#FFFFFF', 0.2), dbtn=dbtn, dedge=mix(dbtn, '#000000', 0.25))


def recolor(s, pal):
    # two-step swap so a new value can never collide with an old one
    for k, v in B.items():
        s = s.replace(v, f'@@{k}@@').replace(v.lower(), f'@@{k}@@')
    for k, v in pal.items():
        s = s.replace(f'@@{k}@@', v)
    return s


def lightfill(s, pal, fill):
    """For a client whose accent is a light color: bars, solid buttons and the quote bars use `fill`, with the accent
    (dark) as the text color on them; links and outlines keep the accent."""
    acc, edge = pal['acc'], pal['edge']
    fedge = mix(fill, '#000000', 0.25)
    for a in (acc, acc.lower()):
        s = s.replace(f'bgcolor="{a}"', f'bgcolor="{fill}"').replace(f'background-color:{a}', f'background-color:{fill}').replace(f'background-color: {a}', f'background-color: {fill}')
        s = re.sub(rf'(border-left:\s*\d+px solid ){re.escape(a)}', rf'\g<1>{fill}', s)
    for e in (edge, edge.lower()):
        s = s.replace(f'border-bottom:4px solid {e}', f'border-bottom:4px solid {fedge}').replace(f'border-bottom: 4px solid {e}', f'border-bottom: 4px solid {fedge}')
    s = re.sub(r'(<a class="button-link"[^>]*style="[^"]*?)color:#FFFFFF', lambda m: m.group(1) + f'color:{acc}', s)
    s = re.sub(r'(\.content-btn a, \.content-btn a:link, \.content-btn a:visited \{[^}]*?color:) #FFFFFF', lambda m: m.group(1) + f' {acc}', s, count=1)
    return s


def build(cid):
    f, c = FACTS[cid], CFG[cid]
    s = TPL

    def rep(old, new):
        nonlocal s
        assert old in s, (cid, old[:90]); s = s.replace(old, new)

    def rrep(pat, new):
        nonlocal s
        assert re.search(pat, s, re.S), (cid, pat[:90]); s = re.sub(pat, lambda m: new, s, count=1, flags=re.S)

    pal = palette(c)
    s = recolor(s, pal)
    rep('https://secure.actblue.com/donate/mberman-email', f['page'])
    rrep(r'https://sbpbc-media\.s3\.amazonaws\.com/public/o-26093/MitchellBermanforCongressLogo\.png', f['logo'])
    rep('<title>Mitchell Berman for Congress</title>', f'<title>{f["org"]}</title>')
    s = re.sub(r'You are receiving this email from Mitchell Berman for Congress\. To unsubscribe, (<a href="\{\{ sb_unsubscribe \}\}" style="[^"]*">)click here</a>\.',
               lambda m: f'{f["top_unsub"]} {m.group(1)}here</a>.', s, count=1)
    assert f['top_unsub'] in s, (cid, 'top strip')
    rep('alt="Mitchell Berman for Congress"', f'alt="{f["org"]}"')
    w = c['logo_w']
    rep('width:260px', f'width:{w}px'); rep('width="260"', f'width="{w}"')
    rep('.header-logo { width: 220px !important; }', f'.header-logo {{ width: {min(w, 230)}px !important; }}')

    foot = f.get('headshot') or f.get('footer_image')
    pw, pr = c.get('portrait', (110, 55))   # (width, corner radius); a wide photo uses e.g. (240, 14)
    if foot:
        img = (f'<a href="{f["page"]}" target="_blank"><img alt="{f.get("signoff") or f["org"]}" class="footer-portrait" src="{foot}" width="{pw}" '
               f'style="display:block;margin:0 auto;width:{pw}px;height:auto;border:0;outline:none;border-radius:{pr}px;" /></a>')
    else:
        img = ('<table align="center" border="0" cellpadding="0" cellspacing="0" class="logo-plate" role="presentation" style="border-collapse:separate !important;border-spacing:0;"><tbody><tr>'
               f'<td align="center" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border-radius:8px;padding:10px 16px;"><a href="{f["page"]}" target="_blank"><img alt="" class="footer-logo" src="{f["logo"]}" width="170" style="display:block;margin:0 auto;width:170px;max-width:100%;height:auto;border:0;outline:none;" /></a></td></tr></tbody></table>')
        rep('</style>', '\t@media (prefers-color-scheme: dark) { .footer-band .logo-plate td { background-color:#FFFFFF !important; } }\n'
            '\t[data-ogsc] .footer-band .logo-plate td, [data-ogsb] .footer-band .logo-plate td { background-color:#FFFFFF !important; }\n\t</style>')
    rrep(r'<img alt="Mitchell Berman" class="footer-portrait"[^>]*/>', img)
    if f.get('head'):
        rep('>Support Mitchell Berman<', f'>{f["head"]}<')
    else:
        rrep(r'\s*<tr>\s*<td align="center"[^>]*class="footer-panel-cell"[^>]*><span[^>]*>Support Mitchell Berman</span></td>\s*</tr>', '')
        rep('padding:0 24px 24px;"><span', 'padding:4px 24px 24px;"><span')
    bio = '<br />\n<br />\n'.join(f['bio'])
    s = re.sub(r'(<span style="[^"]*?)font-size:16px;([^"]*">)Mitchell is a nurse who spent[^<]*',
               lambda m: m.group(1) + 'font-size:15px;' + m.group(2) + bio, s, count=1)
    assert f['bio'][0] in s, (cid, 'bio')

    addr = f.get('address') or []
    if addr:
        lines = ([f'<strong>{f["mail_intro"]}</strong>'] if f.get('mail_intro') else []) + addr
        if f.get('extra_in_address') and f.get('extra_footer'):   # a disclosure that sits right under the mail address in the client's own email
            lines += ['', f['extra_footer']]
        rrep(r'Mitchell Berman for Congress<br />\s*PO Box 44181<br />\s*Racine, WI 53404', '<br />\n'.join(lines))
    else:
        rrep(r'\s*<tr>\s*<td align="center" class="mobile-pad" style="padding:26px 24px 10px;[^>]*>Mitchell Berman for Congress<br />.*?</td>\s*</tr>', '')
        s = re.sub(r'(<td align="center" class="mobile-pad" style="padding:)6px 24px;(">\s*<table align="center"[^>]*class="paid-for-box")',
                   r'\g<1>30px 24px 6px;\2', s, count=1)
    rep('>Paid for by Mitchell Berman for Congress</td>', f'>{f["paid_for"]}</td>')
    extra = f.get('extra_footer')
    if f.get('extra_in_address'):
        extra = None
    if extra:
        extra = extra.replace('LINKSTYLE', f'style="color:{pal["acc"]};text-decoration:underline;font-weight:700;"')
        rrep(r'Mitchell Berman was an RN at the U\.S\. Department of Veterans Affairs\..*?Veterans Affairs\.', extra)
    else:
        rrep(r'\s*<tr>\s*<td align="center" class="mobile-pad" style="padding:16px 24px 6px;[^>]*>Mitchell Berman was an RN.*?</td>\s*</tr>', '')
        rep('padding:6px 24px 36px;', 'padding:16px 24px 36px;')
    link = f'style="color:{pal["acc"]};text-decoration:underline;font-weight:700;"'
    ut = f['unsub_text']
    if 'FEWER' in ut:
        ut = ut.replace('FEWER', f'<a href="{f["fewer_emails"]}" {link}>here</a>')
    k = s.index('<!-- BODY -->') if c.get('no_top_strip') else 0   # with no top strip, the footer line is the one to replace
    above, s = s[:k], s[k:]
    rrep(r'If you believe you received this message in error.*?here</a>\.', ut + ' <a href="{{ sb_unsubscribe }}" ' + link + '>' + f.get('unsub_link', 'here') + '</a>.')
    s = above + s
    so = f.get('signoff') or f['org']
    rrep(r'With care,<br />\s*Mitchell Berman BSN, RN, CEN', 'Thank you,<br />\n' + so)

    if c.get('footer'):
        s = getattr(footer_styles, c['footer'])(s, f, pal, '#1B2733', *([ART] if c['footer'] == 'badge' else []), **({'stripe': c['stripe']} if c.get('stripe') else {}), **({'edge': c['box_edge']} if c.get('box_edge') else {}), **({'logo_bottom': True, 'logo_w': c.get('footer_logo_w', 240)} if c.get('logo_bottom') else {}))

    if c.get('fill'):
        s = lightfill(s, pal, c['fill'])
    if c.get('link'):   # link color in the body text, when the accent is too close to the text color
        L = c['link']
        s = re.sub(r'(a, a:link, u\+#body_style a \{\s*color: )' + re.escape(pal['acc']), lambda m: m.group(1) + L, s, count=1, flags=re.I)
        s = re.sub(r'(a:visited \{ color: )' + re.escape(pal['acc']), lambda m: m.group(1) + L, s, count=1, flags=re.I)
        s = re.sub(r'(a:hover, a:focus \{ color: )#[0-9A-Fa-f]{6}', lambda m: m.group(1) + mix(L, '#000000', 0.3), s, count=1)
    if c.get('dark_ink'):   # darker text on the dark-mode buttons, for more contrast on the lifted fill
        s = re.sub(r'(\.content-btn a:visited\s*\{\s*color:)' + re.escape(pal['edge']) + r'(\s*!important)',
                   lambda m: m.group(1) + c['dark_ink'] + m.group(2), s, flags=re.I)
    if c.get('edge'):   # a colored bottom edge on every button (solid and outlined); the dark-mode button text keeps the darker accent
        e = c['edge']
        s = s.replace(f'border-bottom:4px solid {pal["edge"]}', f'border-bottom:4px solid {e}')
        s = s.replace(f'border-bottom: 4px solid {pal["edge"]} !important;', f'border-bottom: 4px solid {e} !important;')
        s = s.replace(f'border:2px solid {pal["acc"]};border-bottom-width:4px;', f'border:2px solid {pal["acc"]};border-bottom:4px solid {e};')
        s = s.replace('border-bottom-width: 4px !important;', f'border-bottom: 4px solid {e} !important;')
    if c.get('footer_rule'):   # color of the thin rule on top of the footer box
        a_, b_ = footer_styles._outer_table(s, 'class="footer-panel"')
        box_ = s[a_:b_]
        box_ = re.sub(rf'(bgcolor=")#{pal["acc"].lstrip("#")}(" class="accent-rule"[^>]*background-color:)#{pal["acc"].lstrip("#")}(;color:)#{pal["acc"].lstrip("#")}',
                      lambda m: m.group(1) + c['footer_rule'] + m.group(2) + c['footer_rule'] + m.group(3) + c['footer_rule'], box_, count=1, flags=re.I)
        s = s[:a_] + box_ + s[b_:]
    try:
        _a, _b = footer_styles._outer_table(s, 'class="footer-panel"')
    except Exception:
        _a = _b = -1
    if _a != -1 and _b != -1:   # button rows in the default footer box: give the row cells the panel color so dark mode does not paint them darker than the card
        _box = s[_a:_b]
        _t = re.search(r'bgcolor="(#[0-9A-Fa-f]{6})" class="footer-panel-cell"', _box)
        if _t:
            _box = re.sub(r'<tr><td style="padding:(0 0 12px|0);">(<table)',
                          lambda m: f'<tr><td class="footer-panel-cell" bgcolor="{_t.group(1)}" style="background-color:{_t.group(1)};padding:{m.group(1)};">' + m.group(2), _box)
            s = s[:_a] + _box + s[_b:]
    if c.get('no_once'):   # drop the GIVE ONCE button from the default footer box
        s, n_ = re.subn(r'<tr><td[^>]*><table[^>]*class="footer-btn-ghost"(?:(?!</table>).)*?GIVE ONCE.*?</table></td></tr>\s*', '', s, count=1, flags=re.S)
        assert n_ == 1, (cid, 'GIVE ONCE row')
    if c.get('look') == 'cool':
        s = looks.cool(s, f, pal, c)
    if c.get('look') == 'sticker':
        s = looks.sticker(s, f, pal, c)
    if cid != 'berman':
        left = [w for w in ('Mitchell Berman', 'Berman', 'mberman', 'Racine', 'Department of Veterans Affairs', 'o-26093') if w in s]
        assert not left, (cid, left)
    s = caps.fix_html(s)

    out = BASE / 'out' / cid
    out.mkdir(parents=True, exist_ok=True)
    (out / f'{cid}_sb_template.html').write_text(s, encoding='utf-8')
    comp = recolor(COMP, pal).replace('https://secure.actblue.com/donate/mberman-email', f['page'])
    comp = re.sub(r'With care,<br />\s*Mitchell Berman BSN, RN, CEN', 'Thank you,<br />\n' + so, comp)
    (out / f'{cid}_sb_components.html').write_text(comp, encoding='utf-8')
    try:
        import jinja2
        pv = jinja2.Environment().from_string(s).render(sb_first_name=None, sb_unsubscribe='#', sb_email='', sb_max_amount_donated=None)
        (out / f'{cid}_preview.html').write_text(pv, encoding='utf-8')
    except Exception as e:
        print(cid, 'jinja render failed:', e)
    print(cid, 'ok', len(s))


if __name__ == '__main__':
    for cid in (sys.argv[1:] or CFG):
        build(cid)
