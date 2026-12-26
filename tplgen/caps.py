"""Paid-for disclaimers are always ALL CAPS (house rule).

fix_html() uppercases the text of the disclaimer cell and also sets text-transform:uppercase on it,
so merged text such as NGP's {{Disclaimer}} shows in caps too. Tags, entities and merge tags are left alone.
"""
import re

_KEEP = re.compile(r'(<[^>]*>|&#?\w+;|\{\{.*?\}\}|\{%.*?%\})', re.S)
_CELL = re.compile(r'(<td\b[^>]*>)((?:(?!</?td\b).)*)(</td>)', re.S)
_PAID = re.compile(r'paid (for )?(and authorized )?by', re.I)


def caps(text):
    return ''.join(part if i % 2 else part.upper() for i, part in enumerate(_KEEP.split(text)))


def fix_html(html):
    def cell(m):
        open_tag, inner, close = m.groups()
        if 'class="paid-for-cell"' not in open_tag and not _PAID.search(inner):
            return m.group()
        if 'text-transform:uppercase' not in open_tag:
            open_tag = open_tag.replace('style="', 'style="text-transform:uppercase;', 1)
        return open_tag + caps(inner) + close
    return _CELL.sub(cell, html)


def fix_plain(text):
    """Plain-text footer: uppercase the paragraph that starts with the disclaimer."""
    return '\n\n'.join(caps(p) if _PAID.match(p.strip()) else p for p in text.split('\n\n'))
