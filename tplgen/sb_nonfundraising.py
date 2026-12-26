"""Make the non-fundraising version of every Switchboard client that is already in the email builder.

Works from the builder's own web-app/clients/<id>/template.html, so hand edits made there are kept:
the footer's donate buttons are removed, every link goes to the client's website, and the "Prefer to donate via
mail?" line and any ActBlue fee notice are dropped (the address, paid-for line and unsubscribe wording stay).
Writes clients/<id>/template-nonfundraising.html and lists it under "templates" in the client's config.json,
which is what makes the builder show the Fundraising / Non-fundraising switch.

Usage:  py sb_nonfundraising.py --web-app ../web-app            # every client with a "website" in facts.json
        py sb_nonfundraising.py --web-app ../web-app matt kam    # just these
Run it again after changing a client's fundraising template. (NGP themes use nonfundraising.py instead.)
"""
import argparse
import json
import pathlib
import re
from html.parser import HTMLParser

HERE = pathlib.Path(__file__).parent
VOID = {'br', 'img', 'meta', 'input', 'hr', 'link', 'area', 'base', 'col', 'source', 'wbr'}
# fundraising wording inside a footer box that is not a button. Only ever removes the client's own sentence.
DROP_ROW = {'matt': ['Denver residents will have their contributions']}
DROP_RE = {'berman': [r'(?:\s*<br ?/?>)*\s*<(strong|b)\b[^>]*>\s*Now, Republicans(?:(?!</\1>).)*</\1>'],
           'jodi': [r'(?:\s*<br ?/?>)*\s*<(strong|b)\b[^>]*>\s*In 2028, she(?:(?!</\1>).)*</\1>']}


class Node:
    def __init__(self, tag, attrs, start, parent=None):
        self.tag, self.attrs, self.start, self.end, self.parent = tag, attrs, start, None, parent
        self.classes = (attrs.get('class') or '').split()


class Tree(HTMLParser):
    """Every element with its start and end position in the text, so elements can be cut without rewriting the rest."""
    def __init__(self, s):
        super().__init__(convert_charrefs=False)
        self.s, self.nodes, self.lines = s, [], [0]
        for line in s.split('\n')[:-1]:
            self.lines.append(self.lines[-1] + len(line) + 1)
        self.stack = []
        self.feed(s)
        self.close()

    def _at(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        n = Node(tag, dict(attrs), self._at(), self.stack[-1] if self.stack else None)
        self.nodes.append(n)
        if tag in VOID or self.get_starttag_text().endswith('/>'):
            n.end = n.start + len(self.get_starttag_text())
        else:
            self.stack.append(n)

    handle_startendtag = handle_starttag

    def handle_endtag(self, tag):
        if not any(n.tag == tag for n in self.stack):
            return
        end = self.s.index('>', self._at()) + 1
        while self.stack:
            n = self.stack.pop()
            n.end = end
            if n.tag == tag:
                break


def cut(s, nodes):
    """s without these elements (nested ones are only cut once)."""
    out, last = [], 0
    for a, b in sorted((n.start, n.end) for n in nodes):
        if a >= last:
            out.append(s[last:a])
            last = b
    return ''.join(out) + s[last:]


def empty(s, node, removed):
    """True when nothing a reader would see is left in this element."""
    inside = [Node('x', {}, r.start - node.start) for r in removed if node.start <= r.start and r.end <= node.end]
    for x, r in zip(inside, [r for r in removed if node.start <= r.start and r.end <= node.end]):
        x.end = r.end - node.start
    rest = cut(s[node.start:node.end], inside)
    if '<img' in rest:
        return False
    return not re.sub(r'<!--.*?-->|<[^>]+>|&nbsp;|\s', '', rest, flags=re.S)


def drop_buttons(box):
    t = Tree(box)
    removed = []
    for a in t.nodes:
        if a.tag != 'a' or not (a.attrs.get('href') or '').startswith('%%FPAGE') or '<img' in box[a.start:a.end]:
            continue
        n = a
        while n and not (n.tag == 'table' and any(re.match(r'(footer|rl)-btn', c) for c in n.classes)):
            n = n.parent
        removed.append(n or a)
    assert removed, 'no footer buttons found'
    while True:   # take out the rows, tables and spacers that only held buttons
        more = []
        for r in removed:
            p = r.parent
            while p and not (p.tag == 'table' and 'footer-panel' in p.classes):
                if not empty(box, p, removed + more):
                    break
                if p.tag in ('tr', 'table', 'div', 'p') and p not in removed + more:
                    more.append(p)
                p = p.parent
        if not more:
            break
        removed += more
    return cut(box, removed)


def drop_row(s, text):
    t = Tree(s)
    at = s.index(text)
    rows = [n for n in t.nodes if n.tag == 'tr' and n.start <= at < n.end]
    return cut(s, [max(rows, key=lambda n: n.start)])


def make(template, website, cid=''):
    s = template.replace('\r\n', '\n')
    i, j = s.index('<!--{FOOTERBOX}-->'), s.index('<!--{/FOOTERBOX}-->')
    box = drop_buttons(s[i:j])
    for text in DROP_ROW.get(cid, []):
        box = drop_row(box, text)
    for pattern in DROP_RE.get(cid, []):
        box, n = re.subn(pattern, '', box, flags=re.S)
        assert n == 1, (cid, 'sentence to drop not found')
    s = s[:i] + box + s[j:]
    s = re.sub(r'(?i)<(strong|b)\b[^>]*>[^<]*\b(?:mail|check)\b[^<]*</\1>\s*<br ?/?>\s*', '', s)
    s = re.sub(r'(?:\s*<br ?/?>)*\s*ActBlue will retain[^<]*', '', s)   # the processing-fee notice only belongs on a donation ask
    s = re.sub(r'%%F?PAGE(?:\|[^%]*)?%%', lambda m: website, s)
    assert not re.search(r'(?i)actblue\.com|prefer to donate', s), (cid, 'donation wording left')
    return s


def plain_footer(text):
    kept = [l for l in str(text or '').split('\n') if not re.search(r'(?i)prefer to donate|address a check|actblue will retain', l)]
    return re.sub(r'\n{3,}', '\n\n', '\n'.join(kept)).strip()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--web-app', required=True, help='path to a checkout of Goodman-Campaigns/web-app')
    a = ap.parse_args()
    web = pathlib.Path(a.web_app)
    facts = json.loads((HERE / 'facts.json').read_text(encoding='utf-8'))
    ids = a.ids or [k for k, v in facts.items() if v.get('platform') != 'ngp' and v.get('website')]
    for cid in ids:
        folder = web / 'clients' / cid
        if not (folder / 'template.html').exists():
            print(cid, ': not a Switchboard client in the builder, skipped')
            continue
        website = facts[cid].get('website')
        assert website, f'{cid}: add "website" to facts.json first'
        src = (folder / 'template.html').read_bytes().decode('utf-8')
        (folder / 'template-nonfundraising.html').write_bytes(make(src, website, cid).replace('\n', '\r\n').encode('utf-8'))
        raw = (folder / 'config.json').read_bytes().decode('utf-8')
        cfg = json.loads(raw)
        entry = {'id': 'nonfundraising', 'name': 'Non-fundraising', 'template': 'template-nonfundraising.html', 'website': website,
                 'plainFooter': plain_footer(cfg.get('plainFooter'))}
        cfg['templates'] = [t for t in cfg.get('templates', []) if t['id'] != 'nonfundraising'] + [entry]
        text = json.dumps(cfg, indent=2, ensure_ascii=False) + ('\n' if raw.endswith('\n') else '')
        (folder / 'config.json').write_bytes((text.replace('\n', '\r\n') if '\r\n' in raw else text).encode('utf-8'))
        print(cid, '->', website)


if __name__ == '__main__':
    main()
