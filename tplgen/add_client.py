"""Turn a generated Switchboard template into a client in the email builder (the Goodman-Campaigns/web-app repo).

Run build_sb.py first (it writes out/<id>/<id>_sb_template.html). This script then:
  1. converts that template into web-app/clients/<id>/template.html (the builder's version: ask variables, preheader,
     body and the donation links become %%TOKENS%%, and the header and footer box get marker comments),
  2. writes web-app/clients/<id>/config.json, copied from an existing Switchboard client (--like) with this client's name,
     donation page, button colors and plain-text footer filled in,
  3. adds <id> to web-app/clients/index.json (it shows as "needs review" in the picker until you add it to
     clients/status.json "approved").

Usage:   py add_client.py <id> --web-app ../web-app --name "Client Name" [--like matt]
Inputs:  out/<id>/<id>_sb_template.html, facts.json, CFG in build_sb.py
Outputs: files in the web-app checkout. Commit and open a PR there yourself.
Run again with --update to refresh an existing client's template.html only (config.json is left alone).
NGP clients ("platform": "ngp" in facts.json) get theme.html instead (the NGP theme, with {{EmailContent}} for the body),
and their config.json starts from kdh.
"""
import argparse, json, pathlib, re, sys

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
import build_sb, footer_styles


def convert(src, page):
    """SB template text -> builder template text (LF line endings)."""
    t = src.replace('\r\n', '\n')
    lines = t.split('\n')
    i0 = next(i for i, l in enumerate(lines) if l.startswith('{% set hp ='))
    i1 = next(i for i in range(i0, len(lines)) if lines[i].startswith('<div style="display: none; max-height: 0px'))
    lines[i0:i1] = ['%%ASKS%%', '%%PREHEADER%%']
    t = '\n'.join(lines)
    assert t.count('</tr><!-- HEADER -->') == 1 and t.count('</tr><!-- BODY -->') == 1
    t = t.replace('</tr><!-- HEADER -->', '</tr><!-- HEADER --><!--{HEADER}-->').replace('</tr><!-- BODY -->', '</tr><!--{/HEADER}--><!-- BODY -->')
    h0, h1 = t.index('<!--{HEADER}-->'), t.index('<!--{/HEADER}-->')
    t = t[:h0] + t[h0:h1].replace(f'href="{page}"', 'href="%%PAGE%%"') + t[h1:]
    b0 = t.index('<h2>Heading goes here</h2>')
    m = re.compile(r'\n\t{9}</td>\n\t{8}</tr>').search(t, b0)   # the sample body cell closes at 9 tabs, its row at 8
    assert m, 'could not find the end of the sample body'
    t = t[:b0] + '%%BODY%%' + t[m.start():]

    def token(m):
        q = m.group(1)
        return 'href="%%FPAGE%%"' if not q else 'href="%%FPAGE|' + q[1:].replace('&amp;', '&') + '%%"'
    a, b = footer_styles._outer_table(t, 'class="footer-panel bd-box"' if 'class="footer-panel bd-box"' in t else 'class="footer-panel"')
    start = t.rfind('<tr>', 0, t.rfind('<td class="mobile-pad"', 0, a))
    end = t.index('</tr>', b) + len('</tr>')
    region = re.sub(r'href="' + re.escape(page) + r'(\?[^"]*)?"', token, t[start:end])
    t = t[:start] + '<!--{FOOTERBOX}-->' + region + '<!--{/FOOTERBOX}-->' + t[end:]
    assert t.count(page) == 0, 'donation page URL left in the template'
    return t


def to_ngp(t, f, cfg):
    """Builder template (from convert) -> NGP VAN theme.html: the builder pastes the email body into {{EmailContent}}
    and the theme is saved in NGP, so donation links are written out and the unsubscribe link is NGP's merge tag."""
    page = f['page']
    for token in ('%%ASKS%%\n', '%%PREHEADER%%\n'):
        assert token in t, token
        t = t.replace(token, '')
    t = re.sub(r'<!--\{/?(?:HEADER|FOOTERBOX)\}-->', '', t)
    t = t.replace('%%BODY%%', '{{EmailContent}}')
    t = re.sub(r'%%F?PAGE(?:\|([^%]*))?%%', lambda m: page + ('?' + m.group(1) if m.group(1) else ''), t)
    if cfg.get('no_top_strip'):   # the client's own emails have no unsubscribe line above the logo
        i, end = t.index('<!-- TOP UNSUBSCRIBE -->'), '</tr><!-- HEADER -->'
        j = t.index(end, i)
        t = t[:i] + '<!-- HEADER -->' + t[j + len(end):]
    else:
        t, n = re.subn(r'(<!-- TOP UNSUBSCRIBE -->\s*<tr>\s*<td[^>]*?)(>)(.*?)(</td>\s*</tr><!-- HEADER -->)',
                       lambda m: m.group(1) + m.group(2) + '{{if IsSentByTargetedEmail}}' + m.group(3) + '{{end}}' + m.group(4), t, count=1, flags=re.S)
        assert n == 1, 'top strip not found'
    # the unsubscribe wording only makes sense in a targeted send
    t, n = re.subn(r'(<td[^>]*>)((?:(?!<td|</td>).)*?<a href="\{\{ sb_unsubscribe \}\}"(?:(?!</td>).)*?)(</td>)',
                   lambda m: m.group(1) + '{{if IsSentByTargetedEmail}}' + m.group(2) + '{{end}}' + m.group(3), t, flags=re.S)
    assert n >= 1, 'unsubscribe line not found'
    t = t.replace('{{ sb_unsubscribe }}', '{{UnsubscribeUrl}}')
    assert not re.search(r'sb_[a-z_]+|\{%|%%[A-Z]', t), 'Switchboard or builder code left in the theme'
    return t


def make_config(cid, name, like_cfg, facts, cfg):
    c = json.loads(like_cfg)
    pal = build_sb.palette(cfg)
    c['id'], c['name'], c['defaultPage'], c['maxContribution'] = cid, name, facts['page'], None
    c.pop('templates', None)   # the --like client's non-fundraising version carries its website and address
    ngp = facts.get('platform') == 'ngp'
    if ngp:   # copied from an NGP client: theme.html output, gold (CFG edge) button edges and highlight
        c['platform'], c['output'] = 'ngp', {'mode': 'body', 'theme': 'theme.html'}
        edge = cfg.get('edge') or cfg.get('sky')   # the second brand color, where the client has one
        c['style'].update(bar=pal['acc'], panel=pal['panel'], btnBg=pal['acc'], btnEdge=edge or pal['edge'], btnText='#FFFFFF',
                          ghostBorder=pal['acc'], ghostText=pal['acc'])
        if edge:
            c['style'].update(ghostEdge=edge, rule=cfg.get('edge') or cfg.get('pop') or edge, hiBg=cfg.get('dark_btn', edge), hiEdge=edge,
                              hiText=cfg.get('dark_ink', '#1B2733'))
        return c
    if cfg.get('fill'):      # light accent: light fill with dark text, dark outlines
        fill = cfg['fill']
        edge = '#%02X%02X%02X' % tuple(round(int(fill[1:][i:i + 2], 16) * 0.75) for i in (0, 2, 4))
        c['style'].update(bar=fill, panel=pal['panel'], btnBg=fill, btnEdge=edge, btnText=cfg['accent'], ghostBorder=cfg['accent'], ghostText=cfg['accent'])
    else:
        c['style'].update(bar=pal['acc'], panel=pal['panel'], btnBg=pal['acc'], btnEdge=pal['edge'], btnText='#FFFFFF', ghostBorder=pal['acc'], ghostText=pal['acc'])
    foot = ([facts['mail_intro']] if facts.get('mail_intro') else []) + facts['address'] + ['', facts['paid_for'].upper(), '',
            facts['unsub_text'] + ' here: {{ sb_unsubscribe }}.']
    c['plainFooter'] = '\n'.join(foot)
    return c


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('id'); ap.add_argument('--web-app', required=True, help='path to a checkout of Goodman-Campaigns/web-app')
    ap.add_argument('--name'); ap.add_argument('--like', default='matt', help='existing Switchboard client whose config.json is the starting point')
    ap.add_argument('--update', action='store_true', help='only rewrite template.html of an existing client')
    a = ap.parse_args()
    web = pathlib.Path(a.web_app)
    f, cfg = build_sb.FACTS[a.id], build_sb.CFG[a.id]
    src = (HERE / 'out' / a.id / f'{a.id}_sb_template.html')
    if not src.exists():
        sys.exit(f'{src} is missing: run  py build_sb.py {a.id}  first')
    out = web / 'clients' / a.id
    out.mkdir(parents=True, exist_ok=True)
    ngp = f.get('platform') == 'ngp'
    fname = 'theme.html' if ngp else 'template.html'
    text = convert(src.read_text(encoding='utf-8'), f['page'])
    if ngp:
        text = to_ngp(text, f, cfg)
        if a.like == 'matt':
            a.like = 'kdh'
    (out / fname).write_bytes(text.replace('\n', '\r\n').encode('utf-8'))
    print('wrote', out / fname)
    if a.update:
        return
    if not a.name:
        sys.exit('--name is required for a new client (use the name from the Client Assignments sheet)')
    like = (web / 'clients' / a.like / 'config.json').read_text(encoding='utf-8')
    cfgd = make_config(a.id, a.name, like, f, cfg)
    (out / 'config.json').write_bytes(json.dumps(cfgd, indent=2, ensure_ascii=False).replace('\n', '\r\n').encode('utf-8'))
    ix = web / 'clients' / 'index.json'
    lst = json.loads(ix.read_text(encoding='utf-8'))
    if a.id not in lst:
        lst.append(a.id); ix.write_text(json.dumps(lst), encoding='utf-8')
    print('wrote', out / 'config.json', '| index.json now lists', len(lst), 'clients')


if __name__ == '__main__':
    main()
