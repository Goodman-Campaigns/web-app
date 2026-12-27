"""Alternate footer-box layouts, so clients whose lists overlap don't look like each other.

The default box (Crowley and most others) is centered: round photo, centered heading and bio,
three amounts in a row, then two full-width buttons on a pale tinted panel with a top rule.

aside:  white card with a yellow left stripe, small left-aligned heading, photo floated right of the bio, buttons last.

badge:  nurse's ID badge: navy header band (label, stethoscope), pale-blue card, arch photo, two raised buttons and a bigger monthly one (Berman).

matched: the default centered box with a bold matching-gift line and only the amount buttons (Matt).

framed: white box with a heavy border, photo left of a left-aligned heading with a short blue rule,
left-aligned bio, flat square buttons in a 2x2 grid, then one solid bright-blue monthly button (no red: that reads Republican).
"""
import re

SANS = 'Arial,Helvetica,sans-serif'


def _outer_table(s, marker):
    """Return (start, end) of the whole <table> carrying `marker`, counting nested tables."""
    i = s.index(marker)
    start = s.rfind('<table', 0, i)
    depth = 0
    for m in re.finditer(r'<table\b|</table>', s[start:]):
        depth += 1 if m.group() != '</table>' else -1
        if depth == 0:
            return start, start + m.end()
    raise ValueError('unclosed table: ' + marker)


def _btn(cls, bg, color, border, label, href):
    return (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" class="{cls}" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tr>'
            f'<td align="center" bgcolor="{bg}" style="background-color:{bg};border:{border};padding:13px 6px;">'
            f'<a class="button-link" href="{href}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.6px;text-align:center;color:{color};text-decoration:none;">{label}</a>'
            '</td></tr></table>')


def _gold_monthly(edge, fill):
    """Dark mode for an `edge` footer: the monthly button is filled with the edge color, with dark text."""
    if not edge:
        return ''
    a = '.footer-band .cj-pop a, .footer-band .cj-pop a:link, .footer-band .cj-pop a:visited'
    td = f'.footer-band .cj-pop td {{ background-color:{fill} !important;border-color:{fill} !important; }}'
    return f'\t@media (prefers-color-scheme: dark) {{ {td} {a} {{ color:#1A1F33 !important; }} }}\n'


def framed(s, f, pal, ink, pop='#1D6FC4', logo_bottom=False, logo_w=240, edge=None):
    # edge: give every button this bottom edge; DONATE MONTHLY is then filled with the accent, and `edge` colors the rule
    acc, page = pal['acc'], f['page']
    photo = f.get('headshot') or f.get('footer_image') or f['logo']
    name = f['head'] or f['org']
    bio = '<br />\n<br />\n'.join(f['bio'])
    cell = 'align="left" bgcolor="#FFFFFF" class="footer-panel-cell"'

    def amount(n, label):
        href = page if n is None else f'{page}?amount={n}'
        b = _btn('footer-btn-ghost', '#FFFFFF', acc, f'2px solid {acc}', label, href)
        return b.replace(f'border:2px solid {acc};', f'border:2px solid {acc};border-bottom:4px solid {edge};') if edge else b

    def pair(a, b, pad):
        return (f'<tr><td class="footer-panel-cell" width="50%" style="padding:0 5px {pad} 0;">{a}</td>'
                f'<td class="footer-panel-cell" width="50%" style="padding:0 0 {pad} 5px;">{b}</td></tr>')

    monthly = _btn('cj-pop', pop, '#FFFFFF', f'2px solid {pop}', 'DONATE MONTHLY', page + '?recurring=1')
    if edge:
        monthly = _btn('cj-pop', acc, '#FFFFFF', f'2px solid {acc}', 'DONATE MONTHLY', page + '?recurring=1')
        monthly = monthly.replace(f'border:2px solid {acc};', f'border:2px solid {acc};border-bottom:4px solid {edge};')
        pop = edge   # the heading rule, and the monthly button in dark mode
    grid = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%">'
            + pair(amount(25, '$25'), amount(50, '$50'), '10px')
            + pair(amount(100, '$100'), amount(None, 'OTHER'), '10px')
            + '<tr><td class="footer-panel-cell" colspan="2" style="padding:0;">'
            + monthly
            + '</td></tr></table>')

    photo_cell = '' if logo_bottom else (f'''<td class="footer-panel-cell cj-photo" width="118" valign="middle" style="width:118px;padding:0 18px 0 0;"><a href="{page}" target="_blank"><img alt="{f.get('signoff') or f['org']}" src="{photo}" width="118" style="display:block;width:118px;max-width:100%;height:auto;border:0;outline:none;" /></a></td>''')
    logo_row = (f'<tr><td {cell} align="center" style="background-color:#FFFFFF;padding:0 22px 28px;text-align:center;"><table align="center" border="0" cellpadding="0" cellspacing="0" class="cj-logo" role="presentation" style="border-collapse:separate !important;border-spacing:0;"><tr><td align="center" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border-radius:8px;padding:10px 16px;"><a href="{page}" target="_blank"><img alt="{f['org']}" src="{f['logo']}" width="{logo_w}" style="display:block;width:{logo_w}px;max-width:100%;height:auto;border:0;outline:none;" /></a></td></tr></table></td></tr>' if logo_bottom else '')
    box = f'''<table border="0" cellpadding="0" cellspacing="0" class="footer-panel" role="presentation" style="border-collapse:separate !important;border-spacing:0;border:3px solid {acc};background-color:#FFFFFF;" width="100%">
<tbody>
<tr><td {cell} style="background-color:#FFFFFF;padding:24px 22px 18px;">
<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>
{photo_cell}
<td class="footer-panel-cell cj-name" valign="middle" align="left" style="text-align:left;">
<span class="cj-head" style="font-family:{SANS};font-size:25px;line-height:1.2;font-weight:700;color:{ink};{'white-space:nowrap;' if len(name) > 20 else ''}">{name}</span>
<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="56" style="margin-top:10px;"><tr><td class="cj-rule" bgcolor="{pop}" height="5" style="height:5px;font-size:5px;line-height:5px;mso-line-height-rule:exactly;background-color:{pop};">&nbsp;</td></tr></table>
</td></tr></table>
</td></tr>
<tr><td {cell} style="background-color:#FFFFFF;padding:0 22px 22px;text-align:left;"><span style="font-family:{SANS};font-size:15px;line-height:1.55;mso-line-height-rule:exactly;font-weight:400;color:{ink};">{bio}</span></td></tr>
<tr><td {cell} style="background-color:{'#FFFFFF'};padding:0 22px {'18px' if logo_bottom else '22px'};">{grid}</td></tr>
{logo_row}</tbody>
</table>'''

    a, b = _outer_table(s, 'class="footer-panel"')
    s = s[:a] + box + s[b:]

    css = f'''\t/* framed footer box */
\t@media screen and (max-width:525px) {{ .cj-photo {{ width:92px !important; }} .cj-photo img {{ width:92px !important; }} .cj-head {{ font-size:21px !important; }} }}
\t{('@media screen and (max-width:525px) { ' + ('' if logo_bottom else 'td.cj-photo, td.cj-name { display:block !important; width:100% !important; box-sizing:border-box !important; } td.cj-photo { padding:0 0 12px 0 !important; } ') + '.cj-head { font-size:19px !important; } } @media screen and (max-width:370px) { .cj-head { font-size:16px !important; } }') if len(name) > 20 else ''}
\t@media (prefers-color-scheme: dark) {{
\t\t.footer-band .footer-panel {{ border-color:{pal['dbtn']} !important; }}
\t\t.footer-band .cj-rule {{ background-color:{pop} !important; }}
\t\t.footer-band .cj-pop td {{ background-color:{pop} !important; }}
\t\t.footer-band .cj-logo td {{ background-color:#FFFFFF !important; }}
\t\t.footer-band .cj-pop a, .footer-band .cj-pop a:link, .footer-band .cj-pop a:visited {{ color:#FFFFFF !important; }}
\t}}
\t[data-ogsc] .footer-band .cj-pop td, [data-ogsb] .footer-band .cj-pop td, [data-ogsc] .footer-band .cj-rule, [data-ogsb] .footer-band .cj-rule {{ background-color:{pop} !important; }}
\t[data-ogsc] .footer-band .cj-pop a {{ color:#FFFFFF !important; }}
{_gold_monthly(edge, pal['dbtn'])}\t</style>'''
    i = s.rfind('</style>')
    return s[:i] + css + s[i + len('</style>'):]


def aside(s, f, pal, ink, stripe='#F2D04B'):
    """Quiet card with a yellow stripe down the left: small heading, bio wrapping around the photo, buttons last."""
    acc, page = pal['acc'], f['page']
    photo = f.get('headshot') or f.get('footer_image') or f['logo']
    bio = '<br />\n<br />\n'.join(f['bio'])
    cell = 'align="left" bgcolor="#FFFFFF" class="footer-panel-cell"'
    after = '<br />\n<br />\n'.join(f.get('bio_after') or [])
    after_row = (f'<tr><td {cell} style="background-color:#FFFFFF;padding:12px 24px 16px;text-align:left;"><span style="font-family:{SANS};font-size:15px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;color:{ink};">{after}</span></td></tr>\n' if after else '')

    def btn(cls, bg, color, label, href):
        return (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" class="{cls}" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tr>'
                f'<td align="center" bgcolor="{bg}" style="background-color:{bg};border:1px solid {acc};border-radius:8px;padding:12px 4px;">'
                f'<a class="button-link" href="{href}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.4px;text-align:center;color:{color};text-decoration:none;">{label}</a>'
                '</td></tr></table>')

    def amount(label, n=None, cls='footer-btn-ghost', bg='#FFFFFF'):
        href = page if n is None else f'{page}?amount={n}'
        return btn(cls, bg, acc, label, href)

    cells = [amount('$15', 15), btn('footer-btn-solid', acc, '#FFFFFF', '$35', page + '?amount=35'), amount('$50', 50)]
    pads = ['0 8px 0 0', '0 8px 0 0', '0']
    row = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>'
           + ''.join(f'<td class="footer-panel-cell" width="33%" style="padding:{pad};">{c}</td>' for c, pad in zip(cells, pads))
           + '</tr></table>')
    monthly = btn('footer-btn-solid', acc, '#FFFFFF', 'Donate monthly &rarr;', page + '?recurring=1')

    box = f'''<table border="0" cellpadding="0" cellspacing="0" class="footer-panel" role="presentation" style="border-collapse:separate !important;border-spacing:0;border:1px solid #DCE5EE;border-left:6px solid {stripe};border-radius:10px;background-color:#FFFFFF;" width="100%">
<tbody>
<tr><td {cell} style="background-color:#FFFFFF;padding:24px 24px 20px;text-align:left;">
<a href="{page}" target="_blank"><img alt="{f.get('signoff') or f['org']}" class="as-photo" src="{photo}" width="124" align="right" style="display:block;float:right;width:124px;height:auto;margin:0 0 10px 18px;border:0;outline:none;" /></a>
<span style="font-family:{SANS};font-size:20px;line-height:1.3;font-weight:700;color:{acc};">{f['head'] or f['org']}</span><br />
<span style="font-family:{SANS};font-size:15px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;color:{ink};">{bio}</span></td></tr>
<tr><td {cell} style="background-color:#FFFFFF;padding:0 24px 8px;">{row}</td></tr>
{after_row}<tr><td {cell} style="background-color:#FFFFFF;padding:0 24px 24px;">{monthly}</td></tr>
</tbody>
</table>'''

    a, b = _outer_table(s, 'class="footer-panel"')
    s = s[:a] + box + s[b:]

    css = f'''\t/* aside footer box */
\t@media screen and (max-width:420px) {{ .as-photo {{ width:88px !important; margin-left:12px !important; }} }}
\t@media (prefers-color-scheme: dark) {{
\t\t.footer-band .footer-panel {{ border-top-color:#2C3742 !important;border-right-color:#2C3742 !important;border-bottom-color:#2C3742 !important; }}
\t}}
\t</style>'''
    i = s.rfind('</style>')
    return s[:i] + css + s[i + len('</style>'):]


def _mix(a, b, t):
    pa = [int(a[k:k + 2], 16) for k in (1, 3, 5)]
    pb = [int(b[k:k + 2], 16) for k in (1, 3, 5)]
    return '#' + ''.join('%02X' % round(x + (y - x) * t) for x, y in zip(pa, pb))


def badge(s, f, pal, ink, art):
    """Nurse's ID badge: a navy header band (label on the left, stethoscope on the right) over a pale-blue card with the
    arch photo, the credentials line as the name and the bio, then two raised "Chip in" buttons side by side and a bigger
    outlined monthly button underneath. `art` holds the URL of steth.png."""
    acc, page = pal['acc'], f['page']
    tint = _mix(pal['dbtn'], '#FFFFFF', 0.72)
    edge_solid = _mix(acc, '#000000', 0.4)
    photo = f.get('headshot') or f.get('footer_image') or f['logo']
    bio_first = f['bio'][0]
    bio_rest = '<br />\n<br />\n'.join(f['bio'][1:])
    font = f'font-family:{SANS};'
    top = f'bgcolor="{tint}" class="footer-panel-cell bd-top"'
    band = f'bgcolor="{acc}" class="footer-panel-cell bd-band"'

    def amount(n, pad):
        return (f'<td width="50%" {top} style="background-color:{tint};padding:{pad};">'
                f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" class="footer-btn-solid" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tr>'
                f'<td align="center" bgcolor="{acc}" style="background-color:{acc};border:1px solid {acc};border-bottom:4px solid {edge_solid};border-radius:10px;padding:0;">'
                f'<a class="button-link" href="{page}?amount={n}" target="_blank" style="display:block;padding:14px 4px 11px;{font}font-size:17px;line-height:22px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.3px;text-align:center;color:#FFFFFF;text-decoration:none;">Chip in ${n} &rarr;</a>'
                '</td></tr></table></td>')

    amounts = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>'
               + amount(15, '0 5px 0 0') + amount(35, '0 0 0 5px') + '</tr></table>')
    monthly = (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" class="footer-btn-ghost" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tr>'
               f'<td align="center" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:2px solid {acc};border-bottom:4px solid {acc};border-radius:10px;padding:0;">'
               f'<a class="button-link" href="{page}?recurring=1&amp;amount=15" target="_blank" style="display:block;padding:19px 4px 16px;{font}font-size:20px;line-height:26px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.3px;text-align:center;color:{acc};text-decoration:none;">Chip in $15 monthly &rarr;</a>'
               '</td></tr></table>')

    box = f'''<table border="0" cellpadding="0" cellspacing="0" class="footer-panel bd-box" role="presentation" style="border-collapse:separate !important;border-spacing:0;background-color:{tint};border-radius:18px;" width="100%">
<tbody>
<tr><td {band} style="background-color:{acc};padding:0;border-radius:18px 18px 0 0;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>
<td valign="middle" align="left" {band} style="background-color:{acc};padding:14px 0 14px 26px;border-radius:18px 0 0 0;"><span style="{font}font-size:12px;line-height:16px;font-weight:700;letter-spacing:2px;color:#FFFFFF;">{(f['head'] or f['org']).upper()}</span></td>
<td valign="middle" align="right" width="64" {band} style="background-color:{acc};padding:10px 24px 10px 0;border-radius:0 18px 0 0;"><img alt="" src="{art['steth']}" width="32" height="32" style="display:block;width:32px;height:32px;border:0;margin-left:auto;" /></td>
</tr></table></td></tr>
<tr><td align="left" {top} style="background-color:{tint};padding:26px 30px 0;text-align:left;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>
<td valign="top" {top.replace('bd-top','bd-top bd-pcell')} style="background-color:{tint};padding:0 20px 0 0;"><a href="{page}" target="_blank"><img alt="{f.get('signoff') or f['org']}" class="bd-photo" src="{photo}" width="108" style="display:block;width:108px;height:auto;border:4px solid #FFFFFF;border-radius:56px 56px 12px 12px;outline:none;" /></a></td>
<td valign="top" {top.replace('bd-top','bd-top bd-ncell')} style="background-color:{tint};padding:0;text-align:left;"><span style="{font}font-size:20px;line-height:1.35;font-weight:700;color:{ink};">{f.get('signoff') or ''}</span><br />
<span style="{font}font-size:15px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;color:{ink};">{bio_first}</span></td></tr></table></td></tr>
<tr><td align="left" {top} style="background-color:{tint};padding:16px 30px 24px;text-align:left;"><span style="{font}font-size:15px;line-height:1.6;mso-line-height-rule:exactly;font-weight:400;color:{ink};">{bio_rest}</span></td></tr>
<tr><td align="left" {top} style="background-color:{tint};padding:0 30px 12px;">{amounts}</td></tr>
<tr><td align="left" {top} style="background-color:{tint};padding:0 30px 30px;border-radius:0 0 18px 18px;">{monthly}</td></tr>
</tbody>
</table>'''

    a, b = _outer_table(s, 'class="footer-panel"')
    s = s[:a] + box + s[b:]
    css = '''\t/* badge footer box */
\t@media screen and (max-width:480px) { td.bd-pcell, td.bd-ncell { display:block !important; width:100% !important; box-sizing:border-box !important; } td.bd-pcell { padding:0 0 14px 0 !important; } td.bd-top { text-align:center !important; } td.bd-pcell img.bd-photo { margin:0 auto !important; } }
\t@media (prefers-color-scheme: dark) {
\t\t.footer-band .bd-box td.bd-top { background-color:#1B2431 !important; }
\t\t.footer-band .bd-box td.bd-band { background-color:#16294A !important; }
\t\t.footer-band .bd-box img.bd-photo { border-color:#1B2431 !important; }
\t}
\t[data-ogsc] .footer-band .bd-box td.bd-top, [data-ogsb] .footer-band .bd-box td.bd-top { background-color:#1B2431 !important; }
\t[data-ogsc] .footer-band .bd-box td.bd-band, [data-ogsb] .footer-band .bd-box td.bd-band { background-color:#16294A !important; }
\t</style>'''
    i = s.rfind('</style>')
    return s[:i] + css.replace('\\t', '\t') + s[i + len('</style>'):]


def matched(s, f, pal, ink):
    """Default centered box with only the amount buttons in f['amounts'] (no give-once). Optional: f['emphasis'] is a
    bold accent-colored line between the bio and the buttons (Matt's matching gift); f['monthly'] is the label of a
    solid monthly button under the amounts (e.g. 'Donate monthly &rarr;')."""
    acc, page = pal['acc'], f['page']
    a, b = _outer_table(s, 'class="footer-panel"')
    box = s[a:b]
    cell_end = box.rindex('</td>') + len('</td>')
    cell_start = box.rfind('<td', 0, box.index('padding:0 24px 32px;'))
    open_tag = box[cell_start:box.index('>', cell_start) + 1]
    panel = open_tag.split('bgcolor="')[1].split('"')[0]
    pc = f'bgcolor="{panel}" class="footer-panel-cell"'     # inner cells need the panel class so dark mode repaints them
    font = f'font-family:{SANS};'
    n = len(f['amounts'])
    pct = {2: '50%', 3: '33%', 4: '25%'}[n]
    cells = []
    for i, amt in enumerate(f['amounts']):
        pad = '0 4px 0 0' if i == 0 else ('0 0 0 4px' if i == n - 1 else '0 2px')
        cells.append(
            f'<td width="{pct}" {pc} style="background-color:{panel};padding:{pad};"><table border="0" cellpadding="0" cellspacing="0" class="footer-btn-ghost" role="presentation" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tbody><tr>'
            f'<td align="center" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border-radius:6px;border:2px solid {acc};border-bottom-width:4px;padding:14px 10px 12px;">'
            f'<a class="button-link" href="{page}?amount={amt}" style="display:block;{font}font-size:15px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.6px;text-align:center;color:{acc};text-decoration:none;-webkit-text-size-adjust:none;" target="_blank">${amt}</a></td></tr></tbody></table></td>')
    emph = (f'<tr><td align="center" {pc} style="background-color:{panel};padding:4px 4px 18px;"><span style="{font}font-size:17px;line-height:1.45;mso-line-height-rule:exactly;font-weight:700;color:{acc};">{f["emphasis"]}</span></td></tr>'
            if f.get('emphasis') else '')
    monthly = (f'<tr><td {pc} style="background-color:{panel};padding:12px 0 0;"><table border="0" cellpadding="0" cellspacing="0" class="footer-btn-solid" role="presentation" style="border-collapse:separate !important;border-spacing:0;" width="100%"><tbody><tr>'
               f'<td align="center" bgcolor="{acc}" style="background-color:{acc};border-radius:6px;border-bottom:4px solid {pal["edge"]};padding:14px 10px 12px;">'
               f'<a class="button-link" href="{page}?recurring=1" style="display:block;{font}font-size:15px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.6px;text-align:center;color:#FFFFFF;text-decoration:none;-webkit-text-size-adjust:none;" target="_blank">{f["monthly"]}</a></td></tr></tbody></table></td></tr>'
               if f.get('monthly') else '')
    new_cell = (open_tag + '<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody>' + emph +
                f'<tr><td {pc} style="background-color:{panel};padding:0;"><table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tbody><tr>' + ''.join(cells) + '</tr></tbody></table></td></tr>' + monthly +
                '</tbody></table></td>')
    box = box[:cell_start] + new_cell + box[cell_end:]
    return s[:a] + box + s[b:]


amounts = matched


# ---------------------------------------------------------------------------------------------------------------
# postcard (Montana), medallion (Jacobson) and chicagoflag (du Buclet). `edge` is the client's second brand color.
# ---------------------------------------------------------------------------------------------------------------
_CELL = 'align="left" bgcolor="#FFFFFF" class="footer-panel-cell"'


def _row(inner, pad, align='center'):
    return f'<tr><td {_CELL} style="background-color:#FFFFFF;padding:{pad};text-align:{align};">{inner}</td></tr>'


def _bar(color, height, width='100%', cls='fx-bar'):
    return (f'<table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" width="{width}"><tr>'
            f'<td class="{cls}" bgcolor="{color}" height="{height}" style="height:{height}px;font-size:{height}px;line-height:{height}px;mso-line-height-rule:exactly;background-color:{color};">&nbsp;</td></tr></table>')


def _place(s, box, css):
    a, b = _outer_table(s, 'class="footer-panel"')
    s = s[:a] + box + s[b:]
    i = s.rfind('</style>')
    return s[:i] + css + '\t</style>' + s[i + len('</style>'):]


def _panel(style, rows):
    return (f'<table border="0" cellpadding="0" cellspacing="0" class="footer-panel" role="presentation" style="border-collapse:separate !important;border-spacing:0;background-color:#FFFFFF;{style}" width="100%">\n'
            '<tbody>\n' + '\n'.join(rows) + '\n</tbody>\n</table>')


def _dark(rules):
    media = '\n'.join(f'\t\t.footer-band {sel} {{ {rule} }}' for sel, rule in rules)
    return f'\t@media (prefers-color-scheme: dark) {{\n{media}\n\t}}\n'


def postcard(s, f, pal, ink, edge='#5B9BD5'):
    """A framed postcard: the client's header photo (`footer_image`) across the top of a navy-edged card, then the heading,
    the bio and two buttons ($35 once and a filled $15 monthly)."""
    navy, sky, page = pal['acc'], pal['dbtn'], f['page']
    go, dark = '#2F6B48', '#11161D'   # the monthly button, and the page behind the footer in dark mode

    def table(inner, attrs='', style=''):
        return f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" {attrs} style="border-collapse:separate !important;border-spacing:0;{style}">{inner}</table>'

    def cell(inner, pad, align='center', cls='footer-panel-cell mt-in'):
        return f'<td class="{cls}" align="{align}" valign="top" bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding:{pad};text-align:{align};">{inner}</td>'

    def words(text, size, weight, extra, cls):
        return f'<span class="{cls}" style="font-family:{SANS};font-size:{size}px;line-height:1.6;mso-line-height-rule:exactly;font-weight:{weight};color:{navy};{extra}">{text}</span>'

    def button(label, query, bg, fg, line, cls):
        return table(f'<tr><td align="center" class="{cls}" bgcolor="{bg}" style="background-color:{bg};border:2px solid {line};border-radius:6px;padding:13px 2px;">'
                     f'<a class="button-link" href="{page}?{query}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;'
                     f'font-weight:700;letter-spacing:0.6px;text-align:center;color:{fg};text-decoration:none;">{label}</a></td></tr>', 'class="footer-btn-solid mt-btns"')

    def half(inner, pad):
        return cell(inner, pad, cls='mt-in').replace('<td ', '<td width="50%" ')

    photo = (f'<a href="{page}" target="_blank"><img alt="{f["org"]}" src="{f["footer_image"]}" width="592" '
             'style="display:block;width:100%;max-width:100%;height:auto;border:0;outline:none;border-radius:8px 8px 0 0;" /></a>')
    head = words(f['head'].upper(), 22, 700, 'line-height:1.3;letter-spacing:2px;', 'mt-head mt-navy')
    bio = words('<br />\n<br />\n'.join(f['bio']), 16, 400, '', 'mt-navy')
    pair = table('<tr>' + half(button('DONATE $35 ONCE', 'amount=35', '#FFFFFF', navy, navy, 'mt-amt'), '0 10px 0 0')
                 + half(button('DONATE $15 MONTHLY', 'amount=15&recurring=1', go, '#FFFFFF', go, 'mt-more'), '0') + '</tr>')

    def row(inner, pad):
        return f'<tr>{cell(inner, pad, cls="mt-in")}</tr>'

    # nonfundraising.py removes the row marked "button-row"
    card = table(row(photo, '0') + row(head, '20px 24px 10px') + row(bio, '0 30px 22px') + f'<tr class="button-row">{cell(pair, "0 18px 20px", cls="mt-in")}</tr>',
                 'class="mt-card"', f'background-color:#FFFFFF;border:3px solid {navy};border-radius:12px;')
    box = table(f'<tbody><tr>{cell(card, "24px 4px 14px", "left", "footer-panel-cell")}</tr></tbody>', 'class="footer-panel"', 'background-color:#FFFFFF;')
    css = ('\t/* postcard footer box */\n'
           '\t@media screen and (max-width:420px) { .footer-band .mt-head { font-size:18px !important;letter-spacing:1px !important; } .footer-band .mt-btns a { font-size:12px !important;letter-spacing:0 !important; } }\n'
           + _dark([('.footer-panel, .footer-band .footer-panel-cell', f'background-color:{dark} !important;'), ('.mt-card', f'border-color:{sky} !important;'),
                    ('.mt-card .mt-in', f'background-color:{dark} !important;'), ('.mt-navy', 'color:#FFFFFF !important;'),
                    ('.mt-btns td.mt-amt', f'background-color:#1A2533 !important;border-color:{sky} !important;'),
                    ('.mt-btns td.mt-more', f'background-color:{go} !important;border-color:{go} !important;'),
                    ('.mt-btns td.mt-amt a', 'color:#FFFFFF !important;'), ('.mt-btns td.mt-more a', 'color:#FFFFFF !important;')]))
    return _place(s, box, css)


def bluewave(s, f, pal, ink, edge='#2F9E55'):
    """The client's group photo (`footer_image`), their slogan on a solid brand-color band with a thin `edge` stripe under it,
    then the bio on a pale tint and two buttons ($35 once, and a $15 monthly filled in a darker shade of `edge`)."""
    acc, page = pal['acc'], f['page']
    tint, go, dark = '#EDF5FB', '#1F7A43', '#0F1D2C'   # panel behind the bio, the monthly button, and the panel in dark mode

    def cell(inner, pad, cls, bg, extra=''):
        return f'<tr><td class="{cls}" align="center" bgcolor="{bg}" style="background-color:{bg};padding:{pad};text-align:center;{extra}">{inner}</td></tr>'

    def button(label, query, bg, fg, line, cls):
        return (f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" class="footer-btn-solid bw-btns" style="border-collapse:separate !important;border-spacing:0;">'
                f'<tr><td align="center" class="{cls}" bgcolor="{bg}" style="background-color:{bg};border:2px solid {line};border-radius:6px;padding:13px 2px;">'
                f'<a class="button-link" href="{page}?{query}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;'
                f'font-weight:700;letter-spacing:0.6px;text-align:center;color:{fg};text-decoration:none;">{label}</a></td></tr></table>')

    photo = (f'<a href="{page}" target="_blank"><img alt="{f["org"]} volunteers" src="{f["footer_image"]}" width="592" '
             'style="display:block;width:100%;max-width:100%;height:auto;border:0;outline:none;border-radius:10px 10px 0 0;" /></a>')
    head = (f'<span class="bw-head" style="font-family:{SANS};font-size:21px;line-height:1.3;mso-line-height-rule:exactly;font-weight:700;letter-spacing:2px;color:#FFFFFF;">{f["head"].upper()}</span>')
    bio = (f'<span class="bw-ink" style="font-family:{SANS};font-size:16px;line-height:1.6;mso-line-height-rule:exactly;color:{ink};">' + '<br />\n<br />\n'.join(f['bio']) + '</span>')
    pair = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>'
            f'<td width="50%" valign="top" style="padding:0 6px 0 0;">{button("DONATE $35 ONCE", "amount=35", "#FFFFFF", acc, acc, "bw-once")}</td>'
            f'<td width="50%" valign="top" style="padding:0 0 0 6px;">{button("DONATE $15 MONTHLY", "amount=15&recurring=1", go, "#FFFFFF", go, "bw-month")}</td>'
            '</tr></table>')
    # nonfundraising.py removes the row marked "button-row"
    card = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="border-collapse:separate !important;border-spacing:0;">'
            + cell(photo, '0', 'footer-panel-cell', '#FFFFFF', 'font-size:0;line-height:0;')
            + cell(head, '15px 16px', 'bw-band', acc)
            + f'<tr><td class="bw-stripe" height="5" bgcolor="{edge}" style="height:5px;font-size:5px;line-height:5px;mso-line-height-rule:exactly;background-color:{edge};">&nbsp;</td></tr>'
            + cell(bio, '22px 28px 20px', 'bw-tint', tint)
            + f'<tr class="button-row"><td class="bw-tint" bgcolor="{tint}" style="background-color:{tint};padding:0 22px 6px;">{pair}</td></tr>'
            + cell('&nbsp;', '0', 'bw-tint', tint, 'height:18px;font-size:18px;line-height:18px;border-radius:0 0 10px 10px;')
            + '</table>')
    box = ('<table border="0" cellpadding="0" cellspacing="0" class="footer-panel" role="presentation" width="100%" style="border-collapse:separate !important;border-spacing:0;background-color:#FFFFFF;">'
           f'<tbody><tr><td class="footer-panel-cell" bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding:24px 4px 14px;">{card}</td></tr></tbody></table>')
    css = ('\t/* bluewave footer box */\n'
           '\t@media screen and (max-width:420px) { .footer-band .bw-head { font-size:17px !important;letter-spacing:1px !important; } .footer-band .bw-btns a { font-size:12px !important;letter-spacing:0 !important; } }\n'
           + _dark([('.footer-panel, .footer-band .footer-panel-cell', 'background-color:#11161D !important;'), ('.bw-tint', f'background-color:{dark} !important;'),
                    ('.bw-band', f'background-color:{acc} !important;'), ('.bw-stripe', f'background-color:{edge} !important;'), ('.bw-ink', 'color:#FFFFFF !important;'),
                    ('.bw-btns td.bw-once', 'background-color:#16283B !important;border-color:#8FB8DE !important;'),
                    ('.bw-btns td.bw-month', f'background-color:{go} !important;border-color:{go} !important;'),
                    ('.bw-btns td.bw-once a', 'color:#FFFFFF !important;'), ('.bw-btns td.bw-month a', 'color:#FFFFFF !important;')]))
    return _place(s, box, css)


def medallion(s, f, pal, ink, edge='#4FB5E6'):
    """No box: round headshot between two thin lines, spaced caps heading, the bio and four outlined buttons."""
    acc, page = pal['acc'], f['page']
    navy = '#1F2C52'
    face = (f'<a href="{page}" target="_blank"><img alt="{f.get("signoff") or f["org"]}" class="footer-portrait" src="{f["headshot"]}" width="132" '
            'style="display:block;margin:0 auto;width:132px;height:auto;border:0;outline:none;border-radius:50%;" /></a>')
    rule = f'<td class="fx-line" valign="middle" width="50%" style="width:50%;padding:0;">{_bar(edge, 2, cls="fx-rule")}</td>'
    top = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>'
           f'{rule}<td class="footer-panel-cell" align="center" width="160" style="width:160px;padding:0 14px;">{face}</td>{rule}</tr></table>')
    head = f'<span class="fx-head" style="font-family:{SANS};font-size:19px;line-height:1.55;font-weight:700;letter-spacing:3px;color:{acc};">{f["head"].upper()}</span>'
    text = '<br />\n<br />\n'.join(f['bio'])
    body = f'<span style="font-family:{SANS};font-size:15px;line-height:1.55;mso-line-height-rule:exactly;font-weight:400;color:{ink};">{text}</span>'

    def tab(label, query, width, last):
        t = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" class="footer-btn-ghost fx-tabs" style="border-collapse:separate !important;border-spacing:0;"><tr>'
             f'<td align="center" class="fx-tab" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:2px solid {acc};border-bottom:4px solid {edge};border-radius:6px;padding:12px 2px 11px;">'
             f'<a class="button-link" href="{page}?{query}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;font-weight:700;letter-spacing:0.6px;text-align:center;color:{navy};text-decoration:none;">{label}</a></td></tr></table>')
        return f'<td class="footer-panel-cell" width="{width}" style="padding:0 {0 if last else 8}px 0 0;">{t}</td>'

    tabs = ('<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%"><tr>'
            + tab('$25', 'amount=25', '22%', False) + tab('$50', 'amount=50', '22%', False) + tab('$100', 'amount=100', '22%', False)
            + tab('MONTHLY', 'recurring=1', '34%', True) + '</tr></table>')
    box = _panel('', [_row(top, '12px 4px 16px'), _row(head, '0 8px 14px'), _row(body, '0 8px 24px', 'left'), _row(tabs, '0 4px 12px')])
    dark = '#11161D'   # the page behind the footer in dark mode
    css = ('\t/* medallion footer box */\n'
           '\t@media screen and (max-width:420px) { .fx-head { font-size:15px !important; letter-spacing:2px !important; } .fx-tabs a { font-size:12px !important; letter-spacing:0 !important; } }\n'
           + _dark([('.footer-panel', f'background-color:{dark} !important;'), ('.footer-panel-cell', f'background-color:{dark} !important;'),
                    ('.fx-line', f'background-color:{dark} !important;'), ('.fx-head', f'color:{pal["dbtn"]} !important;'),
                    ('.fx-rule', f'background-color:{edge} !important;'), ('.fx-tabs td.fx-tab', f'background-color:#1A2533 !important;border-color:{pal["dbtn"]} !important;border-bottom-color:{edge} !important;'),
                    ('.fx-tabs a', 'color:#FFFFFF !important;')]))
    return _place(s, box, css)


def chicagoflag(s, f, pal, ink, edge='#F57E9B'):
    """Two pale blue stripes as on the Chicago flag. Round photo on the left, with four six-pointed stars, the heading and the first
    paragraph beside it; the rest of the bio and four outlined buttons underneath."""
    acc, page = pal['acc'], f['page']
    sky, deep = '#7EC8EE', '#D6476E'   # the stripes, and a deeper pink that keeps white button text readable

    def cell(inner, pad, extra='', cls='footer-panel-cell', align='left'):
        return f'<td align="{align}" valign="top" bgcolor="#FFFFFF" class="{cls}" style="background-color:#FFFFFF;padding:{pad};text-align:{align};{extra}">{inner}</td>'

    def table(inner, attrs=''):
        return f'<table border="0" cellpadding="0" cellspacing="0" role="presentation" {attrs} style="border-collapse:separate !important;border-spacing:0;">{inner}</table>'

    def text(para):
        return f'<span class="fx-ink" style="font-family:{SANS};font-size:16px;line-height:1.65;mso-line-height-rule:exactly;font-weight:400;color:{acc};">{para}</span>'

    photo = (f'<a href="{page}" target="_blank"><img alt="{f.get("signoff") or f["org"]}" class="fx-face" src="{f["headshot"]}" width="140" '
             'style="display:block;width:140px;height:auto;border:0;outline:none;border-radius:50%;" /></a>')
    star = f'<span class="fx-star" style="font-family:{SANS};font-size:20px;line-height:24px;mso-line-height-rule:exactly;color:{edge};">&#10038;</span>'
    stars = table('<tr>' + ''.join(cell(star, '0 8px 0 0') for _ in range(4)) + '</tr>')
    head = f'<span class="fx-ink" style="font-family:{SANS};font-size:20px;line-height:1.3;mso-line-height-rule:exactly;font-weight:700;letter-spacing:1px;color:{acc};">{f["head"].upper()}</span>'
    words = stars + table(f'<tr>{cell(head, "8px 0 6px")}</tr><tr>{cell(text(f["bio"][0]), "0")}</tr>', 'width="100%"')
    top = table('<tr>' + cell(photo, '6px 22px 0 0', 'width:140px;', 'footer-panel-cell fx-col fx-pic').replace('<td ', '<td width="140" ')
                + cell(words, '0', cls='footer-panel-cell fx-col') + '</tr>', 'width="100%"')
    rest = text('<br />\n<br />\n'.join(f['bio'][1:]))

    def button(label, query, solid):
        bg, fg, line, cls = (deep, '#FFFFFF', deep, 'fx-more') if solid else ('#FFFFFF', acc, acc, 'fx-amt')
        return table(f'<tr><td align="center" class="{cls}" bgcolor="{bg}" style="background-color:{bg};border:2px solid {line};border-radius:5px;padding:12px 2px;">'
                     f'<a class="button-link" href="{page}?{query}" target="_blank" style="display:block;font-family:{SANS};font-size:15px;line-height:20px;mso-line-height-rule:exactly;'
                     f'font-weight:700;letter-spacing:0.6px;text-align:center;color:{fg};text-decoration:none;">{label}</a></td></tr>', 'class="footer-btn-solid fx-btns" width="100%"')

    buttons = (('$25', 'amount=25', '22%'), ('$50', 'amount=50', '22%'), ('$100', 'amount=100', '22%'), ('MONTHLY', 'recurring=1', '34%'))
    row = table('<tr>' + ''.join(cell(button(label, query, label == 'MONTHLY'), f'0 {0 if label == "MONTHLY" else 8}px 0 0', align='center').replace('<td ', f'<td width="{width}" ')
                                 for label, query, width in buttons) + '</tr>', 'width="100%"')
    stripe = _bar(sky, 16, cls='fx-stripe')
    rows = [_row(stripe, '26px 4px 0'), _row(top, '22px 14px 0' if f['bio'][1:] else '22px 14px 22px', 'left')]
    if f['bio'][1:]:
        rows.append(_row(rest, '26px 14px 22px', 'left'))
    rows += [_row(row, '0 8px 22px'), _row(stripe, '0 4px 14px')]
    css = ('\t/* chicagoflag footer box */\n'
           '\t@media screen and (max-width:480px) { .footer-band .fx-col { display:block !important;width:100% !important;box-sizing:border-box; } .footer-band .fx-pic { padding:0 0 14px !important;text-align:left !important; } '
           '.footer-band .fx-pic .fx-face { width:104px !important; } .footer-band .fx-btns a { font-size:12px !important;letter-spacing:0 !important; } }\n')
    dark = '#11161D'   # the page behind the footer in dark mode
    css += _dark([('.footer-panel', f'background-color:{dark} !important;'), ('.footer-panel-cell', f'background-color:{dark} !important;'),
                  ('.fx-stripe', f'background-color:{sky} !important;'), ('.footer-panel span.fx-star', f'color:{edge} !important;'), ('.fx-ink', 'color:#FFFFFF !important;'),
                  ('.fx-btns td.fx-amt', f'background-color:#1A2533 !important;border-color:{sky} !important;'),
                  ('.fx-btns td.fx-more', f'background-color:{deep} !important;border-color:{deep} !important;')])
    a = '.footer-band .fx-btns a'
    css += f'\t@media (prefers-color-scheme: dark) {{ {a}, {a}:link, {a}:visited {{ color:#FFFFFF !important; }} }}\n'
    return _place(s, _panel('', rows), css)
