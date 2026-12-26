"""Whole-template looks, applied on top of a finished client build (after the footer style, before caps.fix).

cool: blues with a little orange, calm and light. Used for clients whose brand has a light blue and an accent color
besides the main blue (McKinney: royal blue, sky blue, orange check mark).
  - three-part stripe under the logo (royal / sky / orange) instead of a single bar
  - short orange rule under the heading, sky-blue quote bar and callout bar
  - body buttons: royal fill, white text, sky-blue bottom edge (outlined buttons get the same edge)
  - footer card: pale ice-blue panel, small rounded photo beside the heading with an orange check, pill buttons
  - dark mode: sky-blue buttons and links, deep-blue card

CFG keys in build_sb.py: accent (royal), sky (light brand color), pop (orange), panel (pale tint of sky).
"""
import re

import footer_styles

NAVY = '#0A1F5C'
DARK_CARD = '#14264F'    # footer card in dark mode
DARK_ROYAL = '#3A6FE8'   # royal stripe segment in dark mode (the light-mode royal is too dark on charcoal)
DARK_BTN = '#2F5FD6'     # button fill in dark mode (royal, lifted so it reads on charcoal)
SANS = 'Arial,Helvetica,sans-serif'


def _pill(cls, bg, fg, border, edge, label, href):
    """Footer button, same shape as the body buttons: square-ish corners, 4px sky bottom edge."""
    b = f'border:2px solid {border};' if border else 'border:0;'
    return (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" class="{cls}" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tr>'
            f'<td align="center" bgcolor="{bg}" style="background-color:{bg};{b}border-bottom:4px solid {edge};border-radius:6px;padding:12px 6px;">'
            f'<a class="button-link" href="{href}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.6px;text-align:center;color:{fg};text-decoration:none;-webkit-text-size-adjust:none;">{label}</a>'
            '</td></tr></table>')


def _calm_footer(s, f, c):
    """Quiet footer card: pale ice-blue panel, small rounded photo beside the heading, pill buttons, one orange check."""
    acc, sky, pop = c['accent'], c['sky'], c['pop']
    page = f['page']
    photo = f.get('headshot') or f.get('footer_image') or f['logo']
    head = f.get('head') or f['org']
    bio = '<br />\n<br />\n'.join(f['bio'])
    alt = f.get('signoff') or f['org']
    bg, line = c.get('card_bg', '#F1F7FC'), c.get('card_line', '#D3E5F3')
    dark_card, dark_line = c.get('dark_card', DARK_CARD), c.get('dark_line', '#2C4A78')
    cell = f'align="left" bgcolor="{bg}" class="footer-panel-cell"'

    def row(inner, pad):
        return f'<tr><td {cell} style="background-color:{bg};padding:{pad};text-align:left;">{inner}</td></tr>'

    top = (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>'
           f'<td class="footer-panel-cell cp-photo" bgcolor="{bg}" width="112" valign="middle" style="width:112px;padding:0 18px 0 0;"><a href="{page}" target="_blank">'
           f'<img alt="{alt}" class="footer-portrait" src="{photo}" width="112" style="display:block;width:112px;max-width:100%;height:auto;border:0;outline:none;border-radius:14px;" /></a></td>'
           f'<td class="footer-panel-cell" bgcolor="{bg}" valign="middle" align="left" style="text-align:left;">'
           f'<span class="cp-head" style="font-family:{SANS};font-size:24px;line-height:1.2;font-weight:700;color:{acc};">{head} <span class="cp-check" style="color:{pop};">&#10003;</span></span></td>'
           '</tr></table>')
    body = f'<span style="font-family:{SANS};font-size:15px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;color:#1B2733;">{bio}</span>'
    cells = ''.join(f'<td class="footer-panel-cell" bgcolor="{bg}" width="33%" style="padding:{p};">{_pill("footer-btn-solid", acc, "#FFFFFF", None, sky, lab, f"{page}?amount={n}")}</td>'
                    for (lab, n), p in zip((('$25', 25), ('$50', 50), ('$100', 100)), ('0 5px 0 0', '0 5px', '0 0 0 5px')))
    amounts = f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>{cells}</tr></table>'
    monthly = _pill("footer-btn-solid", acc, "#FFFFFF", None, sky, "DONATE MONTHLY", page + "?recurring=1")
    once = _pill("footer-btn-ghost", "#FFFFFF", acc, acc, sky, "GIVE ONCE", page)

    box = (f'<table border="0" cellpadding="0" cellspacing="0" class="footer-panel" role="presentation" style="border-collapse:separate !important;border-spacing:0;border:1px solid {line};border-radius:14px;background-color:{bg};" width="100%"><tbody>'
           + row(top, '26px 26px 14px') + row(body, '0 26px 20px') + row(amounts, '0 26px 10px') + (row(monthly, '0 26px 26px') if c.get('no_once') else row(monthly, '0 26px 10px') + row(once, '0 26px 26px')) + '</tbody></table>')
    a, b = footer_styles._outer_table(s, 'class="footer-panel"')
    s = s[:a] + box + s[b:]

    css = f"""\t/* calm footer card */
\t@media screen and (max-width:525px) {{ .cp-photo {{ width:84px !important; }} .cp-photo img {{ width:84px !important; }} .cp-head {{ font-size:20px !important; }} }}
\t@media (prefers-color-scheme: dark) {{
\t\t.footer-band .footer-panel {{ border-color:{dark_line} !important; }}
\t\t.footer-band .footer-panel-cell {{ background-color:{dark_card} !important; }}
\t\t.footer-band .footer-panel-cell span.cp-head {{ color:#FFFFFF !important; }}
\t\t.footer-band .footer-panel-cell span.cp-check {{ color:{pop} !important; }}
\t\t.footer-band .footer-btn-ghost td {{ background-color:{dark_card} !important;border-color:#FFFFFF !important;border-bottom-color:{sky} !important; }}
\t\t.footer-band .footer-btn-ghost a, .footer-band .footer-btn-ghost a:link, .footer-band .footer-btn-ghost a:visited {{ color:#FFFFFF !important; }}
\t}}
\t[data-ogsc] .footer-band .footer-panel-cell, [data-ogsb] .footer-band .footer-panel-cell {{ background-color:{dark_card} !important; }}
\t[data-ogsc] .footer-band span.cp-head, [data-ogsb] .footer-band span.cp-head {{ color:#FFFFFF !important; }}
\t[data-ogsc] .footer-band span.cp-check, [data-ogsb] .footer-band span.cp-check {{ color:{pop} !important; }}
\t</style>"""
    k = s.rfind('</style>')
    return s[:k] + css + s[k + len('</style>'):]


# ---------------------------------------------------------------------------------------------------------------
# rally: a bolder footer card for the cool look (CFG card='rally'). Solid royal card with the photo beside a big name,
# an orange rule, a caps headline, short points with an orange bar, and two buttons: $35 once, then $15 monthly (orange).
# Words come from facts.json "rally" (title, name, head, points). CFG: pop (orange), hot / deep (button orange and edge).
# ---------------------------------------------------------------------------------------------------------------
HEAVY = "font-family:'Arial Black',Arial,Helvetica,sans-serif;font-weight:900;"
RALLY_DARK = '#0A2A7A'   # royal card in dark mode


def _rally_btn(cls, href, bg, fg, label, edge):
    inner = (f'<span style="{HEAVY}font-size:19px;line-height:23px;color:{fg};">{label}'
             '<span class="btn-arrow">&nbsp;&nbsp;&rarr;</span></span>')
    return (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" class="{cls}" style="border-collapse:separate !important;border-spacing:0;">'
            f'<tr><td align="center" bgcolor="{bg}" style="background-color:{bg};border-radius:6px;border-bottom:5px solid {edge};mso-padding-alt:17px 6px 15px;">'
            f'<a href="{href}" target="_blank" style="display:block;color:{fg};text-decoration:none;text-align:center;padding:17px 6px 15px;">{inner}</a></td></tr></table>')


def _rally_footer(s, f, c):
    acc, pop, hot, deep = c['accent'], c['pop'], c['hot'], c['deep']
    page = f['page']
    photo = f.get('headshot') or f.get('footer_image') or f['logo']
    alt = f.get('signoff') or f['org']
    r = f['rally']

    def span(text, color, size, extra='', cls='', heavy=True):
        font = HEAVY if heavy else f'font-family:{SANS};'
        k = f' class="{cls}"' if cls else ''
        return f'<span{k} style="{font}font-size:{size}px;line-height:1.3;color:{color};{extra}">{text}</span>'

    def cell(cls, inner, pad, extra=''):
        return f'<tr><td class="{cls}" align="left" bgcolor="{acc}" style="background-color:{acc};padding:{pad};text-align:left;{extra}">{inner}</td></tr>'

    def table(rows, cls=''):
        k = f' class="{cls}"' if cls else ''
        return f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"{k} style="border-collapse:separate !important;border-spacing:0;">{rows}</table>'

    img = (f'<a href="{page}" target="_blank"><img alt="{alt}" class="footer-portrait rl-photo" src="{photo}" width="206" '
           f'style="display:block;width:206px;max-width:100%;height:auto;border:4px solid {pop};" /></a>')
    name = (span(r['title'], pop, 18, 'letter-spacing:2px;', 'rl-title') + '<br />'
            + span('<br />'.join(r['name']), '#FFFFFF', 42, 'line-height:1.02;letter-spacing:-0.5px;', 'rl-name'))
    top = table(f'<tr><td class="rl rl-pcell" width="214" valign="middle" style="padding:0;width:214px;">{img}</td>'
                f'<td class="rl" valign="middle" style="padding:0 0 0 18px;text-align:left;">{name}</td></tr>')
    head = span('<br />'.join(r['head']), '#FFFFFF', 27, 'text-transform:uppercase;line-height:1.15;', 'rl-head')

    def point(kick, line):
        inner = table(f'<tr><td class="rl-bar" width="6" bgcolor="{pop}" style="background-color:{pop};font-size:1px;line-height:1px;">&nbsp;</td>'
                      f'<td class="rl" style="padding:2px 0 2px 16px;text-align:left;">'
                      f'{span(kick, "#FFFFFF", 19, "text-transform:uppercase;letter-spacing:0.3px;", "rl-kick")}<br />'
                      f'{span(line, "#DCE8FF", 15, "line-height:1.55;", "rl-line", heavy=False)}</td></tr>')
        return cell('rl', inner, '0 28px 22px')

    gap = '<div style="height:12px;line-height:12px;font-size:1px;">&nbsp;</div>'
    buttons = (_rally_btn('rl-btn-w', f'{page}?amount=35', '#FFFFFF', acc, 'Donate $35 Once', hot) + gap
               + _rally_btn('rl-btn-hot', f'{page}?amount=15&amp;recurring=1', hot, '#FFFFFF', 'Donate $15 Monthly', deep))
    rows = (cell('rl', top, '30px 28px 22px')
            + cell('rl rl-rule', head, '20px 28px 24px', f'border-top:4px solid {pop};')
            + ''.join(point(k, v) for k, v in r['points'])
            + cell('rl', buttons, '8px 28px 32px'))
    a, b = footer_styles._outer_table(s, 'class="footer-panel"')
    s = s[:a] + table(rows, 'footer-panel') + s[b:]

    dark = [
        ('td.rl', f'background-color:{RALLY_DARK} !important;'),
        ('td.rl-rule', f'border-top-color:{pop} !important;'),
        ('td.rl-bar', f'background-color:{pop} !important;'),
        ('span.rl-title', f'color:{pop} !important;'),
        ('span.rl-name', 'color:#FFFFFF !important;'),
        ('span.rl-head', 'color:#FFFFFF !important;'),
        ('span.rl-kick', 'color:#FFFFFF !important;'),
        ('span.rl-line', 'color:#DCE8FF !important;'),
        ('.rl-btn-w td', 'background-color:#FFFFFF !important;'),
        ('.rl-btn-w span', f'color:{acc} !important;'),
        ('.rl-btn-hot td', f'background-color:{hot} !important;'),
        ('.rl-btn-hot span', 'color:#FFFFFF !important;'),
    ]
    media = '\n'.join(f'\t\t.footer-band {sel} {{ {rule} }}' for sel, rule in dark)
    outlook = '\n'.join(f'\t[data-ogsc] .footer-band {sel}, [data-ogsb] .footer-band {sel} {{ {rule} }}' for sel, rule in dark)
    css = f"""\t/* rally footer card */
\t@media screen and (max-width:525px) {{ .rl-head {{ font-size:21px !important; }} .rl-name {{ font-size:27px !important; }} .rl-title {{ font-size:12px !important; letter-spacing:1px !important; }} .rl-photo {{ width:104px !important; }} .rl-pcell {{ width:112px !important; }} }}
\t@media (prefers-color-scheme: dark) {{
{media}
\t}}
{outlook}
\t</style>"""
    k = s.rfind('</style>')
    return s[:k] + css + s[k + len('</style>'):]


# ---------------------------------------------------------------------------------------------------------------
# banner: an open footer for the cool look (CFG card='banner'). A solid accent band with the heading and photo, then
# the bio straight on the page (no box, no tint), square-cornered buttons two by two ($25 $50 / $100 monthly) and a
# thin closing bar. Kept deliberately unlike the other Illinois clients' boxes (Kam's sticker, Mike's side stripe).
# ---------------------------------------------------------------------------------------------------------------
def _square_btn(cls, bg, fg, border, label, href):
    return (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" class="{cls}" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tr>'
            f'<td align="center" bgcolor="{bg}" style="background-color:{bg};border:2px solid {border};padding:13px 4px;">'
            f'<a class="button-link" href="{href}" target="_blank" style="display:block;font-family:{SANS};font-size:14px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.4px;text-align:center;color:{fg};text-decoration:none;-webkit-text-size-adjust:none;">{label}</a>'
            '</td></tr></table>')


def _banner_footer(s, f, c):
    acc, sky, pop = c['accent'], c['sky'], c['pop']
    page = f['page']
    photo = f.get('headshot') or f.get('footer_image') or f['logo']
    head = f.get('head') or f['org']
    alt = f.get('signoff') or f['org']
    bio = '<br />\n<br />\n'.join(f['bio'])

    band = (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>'
            f'<td class="bn-head" bgcolor="{acc}" valign="middle" align="left" style="background-color:{acc};padding:24px 12px 24px 26px;text-align:left;">'
            f'<span class="bn-name" style="font-family:{SANS};font-size:31px;line-height:1.15;font-weight:700;color:#FFFFFF;">{head}</span>'
            f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="64" style="margin-top:12px;"><tr><td class="bn-rule" bgcolor="{pop}" height="4" style="height:4px;font-size:4px;line-height:4px;mso-line-height-rule:exactly;background-color:{pop};">&nbsp;</td></tr></table></td>'
            f'<td class="bn-head bn-photo" bgcolor="{acc}" width="156" valign="middle" align="right" style="width:156px;background-color:{acc};padding:18px 22px 18px 0;"><a href="{page}" target="_blank">'
            f'<img alt="{alt}" class="footer-portrait" src="{photo}" width="134" style="display:block;width:134px;max-width:100%;height:auto;border:0;outline:none;" /></a></td></tr></table>')

    def btn(label, query, filled=False):
        href = f'{page}?{query}'
        if filled:
            return _square_btn('footer-btn-solid', acc, '#FFFFFF', acc, label, href)
        return _square_btn('footer-btn-ghost', '#FFFFFF', acc, acc, label, href)

    def pair(a, b, pad):
        return (f'<tr><td class="bn-cell" width="50%" style="padding:0 5px {pad} 0;">{a}</td>'
                f'<td class="bn-cell" width="50%" style="padding:0 0 {pad} 5px;">{b}</td></tr>')

    grid = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%">'
            + pair(btn('$25', 'amount=25'), btn('$50', 'amount=50'), '10px')
            + pair(btn('$100', 'amount=100'), btn('DONATE MONTHLY', 'recurring=1', True), '0') + '</table>')

    def row(cls, inner, pad, bg='#FFFFFF'):
        return f'<tr><td align="left" bgcolor="{bg}" class="{cls}" style="background-color:{bg};padding:{pad};text-align:left;">{inner}</td></tr>'

    text = f'<span class="bn-bio" style="font-family:{SANS};font-size:15px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;color:#1B2733;">{bio}</span>'
    bar = f'<tr><td align="left" bgcolor="{sky}" class="bn-bar" height="6" style="height:6px;font-size:6px;line-height:6px;mso-line-height-rule:exactly;background-color:{sky};">&nbsp;</td></tr>'
    box = (f'<table border="0" cellpadding="0" cellspacing="0" class="footer-panel" role="presentation" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tbody>'
           + row('bn-head', band, '0', acc) + row('bn-body', text, '24px 4px 20px') + row('bn-body', grid, '0 4px 24px') + bar + '</tbody></table>')
    a, b = footer_styles._outer_table(s, 'class="footer-panel"')
    s = s[:a] + box + s[b:]

    dark_band = c.get('dark_band', acc)
    dark = [
        ('td.bn-head', f'background-color:{dark_band} !important;'),
        ('td.bn-body, .footer-band td.bn-cell', 'background-color:#12171C !important;'),
        ('td.bn-rule', f'background-color:{pop} !important;'),
        ('td.bn-bar', f'background-color:{sky} !important;'),
        ('span.bn-name', 'color:#FFFFFF !important;'),
        ('span.bn-bio', 'color:#EAEFF3 !important;'),
        ('.footer-btn-ghost td', f'background-color:#12171C !important;border-color:{sky} !important;'),
        ('.footer-btn-ghost a', 'color:#FFFFFF !important;'),
    ]
    media = '\n'.join(f'\t\t.footer-band {sel} {{ {rule} }}' for sel, rule in dark)
    css = f"""\t/* banner footer */
\t@media screen and (max-width:525px) {{ .bn-name {{ font-size:23px !important; }} .bn-photo {{ width:110px !important; padding-right:14px !important; }} .bn-photo img {{ width:96px !important; }} }}
\t@media (prefers-color-scheme: dark) {{
{media}
\t}}
\t[data-ogsc] .footer-band td.bn-head, [data-ogsb] .footer-band td.bn-head {{ background-color:{dark_band} !important; }}
\t[data-ogsc] .footer-band span.bn-name, [data-ogsb] .footer-band span.bn-name {{ color:#FFFFFF !important; }}
\t</style>"""
    k = s.rfind('</style>')
    return s[:k] + css + s[k + len('</style>'):]


def cool(s, f, pal, c):
    acc, edge, panel = pal['acc'], pal['edge'], pal['panel']
    sky, pop = c['sky'], c['pop']
    dark_royal, dark_fill = c.get('dark_royal', DARK_ROYAL), c.get('dark_fill', DARK_BTN)   # dark mode: stripe, button fill

    def sub(pattern, repl, text, count=1, flags=re.S):
        out, n = re.subn(pattern, lambda m: repl(m) if callable(repl) else repl, text, count=count, flags=flags)
        assert n, ('looks.cool: no match', pattern[:80])
        return out

    # 1. footer card: calm (default), rally or banner
    s = {'rally': _rally_footer, 'banner': _banner_footer}.get(c.get('card'), _calm_footer)(s, f, c)

    # 2. stripe under the logo: royal | sky | orange
    seg = lambda cls, w, col: (f'<td bgcolor="{col}" class="{cls}" width="{w}%" height="8" style="font-size:8px;line-height:8px;mso-line-height-rule:exactly;'
                              f'height:8px;background-color:{col};">&nbsp;</td>')
    stripe = ('<tr><td style="padding:0;font-size:0;line-height:0;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="border-collapse:collapse;"><tbody><tr>'
              + seg('stripe-royal', 60, acc) + seg('stripe-sky', 26, sky) + seg('stripe-pop', 14, pop) + '</tr></tbody></table></td></tr>')
    s = sub(rf'<tr>\s*<td bgcolor="{acc}" class="accent-rule" height="6"[^>]*>&nbsp;</td>\s*</tr>(?=<!-- BODY -->)', stripe, s)

    # 3. short orange rule under the body heading, sky quote bar and callout bar
    i = s.index('style="margin:0 0 22px;" width="48"')
    j = s.index('</table>', i)
    seg_html = re.sub(rf'bgcolor="{acc}" class="accent-rule"(.*?)background-color:{acc};color:{acc};',
                      lambda m: f'bgcolor="{pop}" class="spark"{m.group(1)}background-color:{pop};color:{pop};', s[i:j], count=1, flags=re.S)
    s = s[:i] + seg_html + s[j:]
    s = s.replace('width="48"', 'width="64"', 1)
    s = s.replace(f'class="pq-cell" style="border-left:6px solid {acc};', f'class="pq-cell" style="border-left:6px solid {sky};')
    s = s.replace(f'border-left:5px solid {acc};background-color:{panel};', f'border-left:5px solid {sky};background-color:{panel};')

    # 4. sky bottom edge on every body button
    s = s.replace(f'border-bottom:4px solid {edge}', f'border-bottom:4px solid {sky}')
    s = s.replace(f'border:2px solid {acc};border-bottom-width:4px;', f'border:2px solid {acc};border-bottom:4px solid {sky};')
    s = s.replace(f'border-bottom: 4px solid {edge} !important;', f'border-bottom: 4px solid {sky} !important;')
    s = s.replace('border-bottom-width: 4px !important;', f'border-bottom: 4px solid {sky} !important;')

    # 5. dark mode
    css = f'''
\t/* cool look */
\t.spark {{ background-color:{pop} !important; }}
\t@media (prefers-color-scheme: dark) {{
\t\t.stripe-royal {{ background-color:{dark_royal} !important; }}
\t\t.main-bg td.spark {{ background-color:{pop} !important;color:{pop} !important; }}
\t\t.content-btn td, .footer-band .footer-btn-solid td {{ background-color:{dark_fill} !important;border-color:{dark_fill} !important;border-bottom-color:{sky} !important; }}
\t\t.content-btn a, .content-btn a:link, .content-btn a:visited, .footer-band .footer-btn-solid a, .footer-band .footer-btn-solid a:link, .footer-band .footer-btn-solid a:visited {{ color:#FFFFFF !important; }}
\t\t.content-btn-ghost td {{ border-bottom-color:{sky} !important; }}
\t}}
\t[data-ogsc] .stripe-royal, [data-ogsb] .stripe-royal {{ background-color:{dark_royal} !important; }}
\t[data-ogsc] .main-bg td.spark, [data-ogsb] .main-bg td.spark {{ background-color:{pop} !important;color:{pop} !important; }}
\t[data-ogsc] .content-btn td, [data-ogsb] .content-btn td, [data-ogsc] .footer-band .footer-btn-solid td, [data-ogsb] .footer-band .footer-btn-solid td {{ background-color:{dark_fill} !important;border-color:{dark_fill} !important;border-bottom-color:{sky} !important; }}
\t[data-ogsc] .content-btn a, [data-ogsb] .content-btn a, [data-ogsc] .footer-band .footer-btn-solid a, [data-ogsb] .footer-band .footer-btn-solid a {{ color:#FFFFFF !important; }}
\t[data-ogsc] .content-btn-ghost td, [data-ogsb] .content-btn-ghost td {{ border-bottom-color:{sky} !important; }}
\t</style>'''
    k = s.rfind('</style>')
    return s[:k] + css.lstrip('\n') + s[k + len('</style>'):]


# ---------------------------------------------------------------------------------------------------------------
# sticker: a playful look for youth-led organizations (VOT PAC). Still white, one blue, Arial, designed dark mode.
#   - rounded, spaced stripe under the logo (navy / sky / pale) instead of one solid bar
#   - short heading rule becomes a thick rounded sky "marker" line
#   - links get a pale-sky highlighter background
#   - chunkier buttons: 12px corners and a 5px sky bottom edge (outlined buttons too)
#   - footer: sticker card with a thick navy outline and a hard sky offset shadow, logo on top, small stars
# CFG keys in build_sb.py: accent (navy), sky (brand blue), tint (pale sky for the highlighter and card).
# ---------------------------------------------------------------------------------------------------------------
S_DARK_CARD = '#0E2747'
S_DARK_LINE = '#62B5EB'
S_DARK_SHADOW = '#2C7AAC'
S_DARK_MARK = '#17406A'


def _sbtn(cls, bg, fg, border, edge, label, href):
    """Sticker button: 12px corners, 5px colored bottom edge."""
    b = f'border:2px solid {border};' if border else 'border:0;'
    return (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" class="{cls}" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tr>'
            f'<td align="center" bgcolor="{bg}" style="background-color:{bg};{b}border-bottom:5px solid {edge};border-radius:12px;padding:12px 6px 10px;">'
            f'<a class="button-link" href="{href}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.6px;text-align:center;color:{fg};text-decoration:none;-webkit-text-size-adjust:none;">{label}</a>'
            '</td></tr></table>')


def _sticker_footer(s, f, c):
    acc, sky, tint = c['accent'], c['sky'], c['tint']
    page = f['page']
    head = f.get('head') or f['org']
    bio = '<br />\n<br />\n'.join(f['bio'])
    alt = f.get('signoff') or f['org']
    logo = f['logo']
    cellattr = f'align="center" bgcolor="{tint}" class="footer-panel-cell"'

    def row(inner, pad):
        return f'<tr><td {cellattr} style="background-color:{tint};padding:{pad};text-align:center;">{inner}</td></tr>'

    top = (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" align="center" style="border-collapse:separate;margin:0 auto;"><tr>'
           f'<td class="sk-logo" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border-radius:14px;padding:4px 14px;">'
           f'<a href="{page}" target="_blank"><img alt="{alt}" class="footer-portrait" src="{logo}" width="180" style="display:block;width:180px;max-width:100%;height:auto;border:0;outline:none;" /></a></td></tr></table>')
    if c.get('photo') and f.get('headshot'):   # round photo instead of the logo chip
        pw = c.get('photo_w', 128)
        top = (f'<a href="{page}" target="_blank"><img alt="{alt}" class="footer-portrait sk-photo" src="{f["headshot"]}" width="{pw}" '
               f'style="display:block;margin:0 auto;width:{pw}px;height:auto;border:4px solid {sky};border-radius:{pw}px;outline:none;" /></a>')
    stars = f'<span class="sk-stars" style="font-family:{SANS};font-size:15px;line-height:1;letter-spacing:7px;color:{sky};">&#9733; &#9733; &#9733;</span>'
    heading = f'<span class="sk-head" style="font-family:{SANS};font-size:24px;line-height:1.2;font-weight:700;color:{acc};">{head}</span>'
    text = f'<span style="font-family:{SANS};font-size:15px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;color:#1B2733;">{bio}</span>'
    cells = ''.join(f'<td class="footer-panel-cell" bgcolor="{tint}" width="33%" style="padding:{p};">{_sbtn("footer-btn-solid", acc, "#FFFFFF", None, sky, lab, f"{page}?amount={n}")}</td>'
                    for (lab, n), p in zip((('$25', 25), ('$50', 50), ('$100', 100)), ('0 5px 0 0', '0 5px', '0 0 0 5px')))
    amounts = f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>{cells}</tr></table>'
    monthly = _sbtn("footer-btn-solid", acc, "#FFFFFF", None, sky, "DONATE MONTHLY", page + "?recurring=1")

    card = (f'<table border="0" cellpadding="0" cellspacing="0" class="footer-panel" role="presentation" style="border-collapse:separate !important;border-spacing:0;border:3px solid {acc};border-radius:16px;background-color:{tint};" width="100%"><tbody>'
            + row(top, '28px 26px 8px') + row(stars, '8px 26px 2px') + row(heading, '4px 26px 12px') + row(text, '0 26px 22px')
            + row(amounts, '0 26px 10px') + row(monthly, '0 26px 28px') + '</tbody></table>')
    box = (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="border-collapse:separate !important;border-spacing:0;"><tr>'
           f'<td class="sk-shadow" bgcolor="{sky}" style="background-color:{sky};border-radius:19px;padding:0 8px 8px 0;">{card}</td></tr></table>')
    a, b = footer_styles._outer_table(s, 'class="footer-panel"')
    s = s[:a] + box + s[b:]

    css = f"""\t/* sticker footer */
\t@media screen and (max-width:525px) {{ .sk-head {{ font-size:21px !important; }} }}
\t@media (prefers-color-scheme: dark) {{
\t\t.footer-band .sk-shadow {{ background-color:{S_DARK_SHADOW} !important; }}
\t\t.footer-band .footer-panel {{ border-color:{S_DARK_LINE} !important; }}
\t\t.footer-band .footer-panel-cell {{ background-color:{S_DARK_CARD} !important; }}
\t\t.footer-band td.sk-logo {{ background-color:#FFFFFF !important; }}
\t\t.footer-band img.sk-photo {{ border-color:{S_DARK_LINE} !important; }}
\t\t.footer-band .footer-panel-cell span.sk-head {{ color:#FFFFFF !important; }}
\t\t.footer-band .footer-panel-cell span.sk-stars {{ color:{S_DARK_LINE} !important; }}
\t\t.footer-band .footer-btn-ghost td {{ background-color:{S_DARK_CARD} !important;border-color:#FFFFFF !important;border-bottom-color:{S_DARK_LINE} !important; }}
\t\t.footer-band .footer-btn-ghost a, .footer-band .footer-btn-ghost a:link, .footer-band .footer-btn-ghost a:visited {{ color:#FFFFFF !important; }}
\t}}
\t[data-ogsc] .footer-band .footer-panel-cell, [data-ogsb] .footer-band .footer-panel-cell {{ background-color:{S_DARK_CARD} !important; }}
\t[data-ogsc] .footer-band span.sk-head, [data-ogsb] .footer-band span.sk-head {{ color:#FFFFFF !important; }}
\t</style>"""
    k = s.rfind('</style>')
    return s[:k] + css + s[k + len('</style>'):]


def sticker(s, f, pal, c):
    acc, edge, panel = pal['acc'], pal['edge'], pal['panel']
    sky, tint = c['sky'], c['tint']

    def sub(pattern, repl, text, count=1, flags=re.S):
        out, n = re.subn(pattern, lambda m: repl(m) if callable(repl) else repl, text, count=count, flags=flags)
        assert n, ('looks.sticker: no match', pattern[:80])
        return out

    s = _sticker_footer(s, f, c)

    # stripe under the logo: three rounded segments with white gaps
    seg = lambda cls, w, col: (f'<td bgcolor="{col}" class="{cls}" width="{w}%" height="8" style="font-size:8px;line-height:8px;mso-line-height-rule:exactly;height:8px;'
                              f'background-color:{col};border-radius:4px;">&nbsp;</td>')
    gap = '<td width="2%" style="font-size:0;line-height:0;">&nbsp;</td>'
    stripe = ('<tr><td style="padding:0 0 0;font-size:0;line-height:0;" class="sk-gaprow"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="border-collapse:separate;"><tbody><tr>'
              + seg('sk-navy', 46, acc) + gap + seg('sk-sky', 30, sky) + gap + seg('sk-tint', 20, '#BFE3FA') + '</tr></tbody></table></td></tr>')
    s = sub(rf'<tr>\s*<td bgcolor="{acc}" class="accent-rule" height="6"[^>]*>&nbsp;</td>\s*</tr>(?=<!-- BODY -->)', stripe, s)

    # heading rule: thick rounded marker line in sky
    i = s.index('style="margin:0 0 22px;" width="48"')
    j = s.index('</table>', i)
    seg_html = re.sub(rf'bgcolor="{acc}" class="accent-rule" height="6" style="font-size:6px;line-height:6px;mso-line-height-rule:exactly;height:6px;background-color:{acc};color:{acc};',
                      f'bgcolor="{sky}" class="accent-rule" height="8" style="font-size:8px;line-height:8px;mso-line-height-rule:exactly;height:8px;background-color:{sky};color:{sky};border-radius:4px;',
                      s[i:j], count=1, flags=re.S)
    s = s[:i] + seg_html + s[j:]
    s = s.replace('width="48"', 'width="64"', 1)

    # quote and callout bars in sky
    s = s.replace(f'class="pq-cell" style="border-left:6px solid {acc};', f'class="pq-cell" style="border-left:6px solid {sky};')
    s = s.replace(f'border-left:5px solid {acc};background-color:{panel};', f'border-left:5px solid {sky};background-color:{panel};')

    # chunkier buttons
    s = s.replace(f'border-bottom: 4px solid {edge} !important;', f'border-bottom: 5px solid {sky} !important;')
    s = s.replace('border-bottom-width: 4px !important;', f'border-bottom: 5px solid {sky} !important;')
    s = s.replace('border-radius: 6px !important;', 'border-radius: 12px !important;')

    # highlighter links: pale-sky background behind the link text (buttons and footer links excluded)
    if not c.get('no_mark'):   # no_mark=True keeps plain links
        s = sub(r'(a, a:link, u\+#body_style a \{\s*color: [^;]+;)', lambda m: m.group(1) + f'\n\t\t\tbackground-color: {c.get("mark", tint)};', s)
    dark_mark = '' if c.get('no_mark') else f'\t\ta, a:link, u+#body_style a {{ background-color:{S_DARK_MARK} !important; }}\n'
    css = f"""
\t/* sticker look */
\t.content-btn a, .content-btn-ghost a, .footer-band a, .top-strip a {{ background-color: transparent !important; }}
\t@media (prefers-color-scheme: dark) {{
{dark_mark}\t\t.content-btn a, .content-btn-ghost a, .footer-band a, .top-strip a {{ background-color: transparent !important; }}
\t\t.sk-navy {{ background-color:{sky} !important; }}
\t\t.sk-sky {{ background-color:#62B5EB !important; }}
\t\t.sk-tint {{ background-color:#2C4A66 !important; }}
\t\t.content-btn td, .footer-band .footer-btn-solid td {{ border-bottom-color:#1F6FA8 !important; }}
\t\t.content-btn-ghost td {{ border-bottom-color:{S_DARK_LINE} !important; }}
\t}}
\t[data-ogsc] .sk-navy, [data-ogsb] .sk-navy {{ background-color:{sky} !important; }}
\t</style>"""
    k = s.rfind('</style>')
    s = s[:k] + css.lstrip('\n') + s[k + len('</style>'):]
    return s
