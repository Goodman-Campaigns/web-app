/* Editing an existing template in place: its wording, pictures, links, colors and amounts, without rebuilding it.
 * Only the changes ("ops") are what matter: the builder re-applies them to the current file in clients/<id>/, so a
 * later layout fix to that file still comes through. A change whose original text is gone is simply skipped.
 * ops = { text: {original: new}, image: {src: new}, width: {src: new}, link: {url: new}, color: {'#AABBCC': new},
 *         amount: {'15': '20'}, page: {original: new} } */
window.TemplateEdits = (function () {
'use strict';
const PART = /<!--[\s\S]*?-->|<(style|script|title)\b[\s\S]*?<\/\1\s*>|<![^>]*>|<\/?[a-z](?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const HEX = /#[0-9a-f]{6}\b/gi;
const decoder = document.createElement('textarea');
const decode = s => { decoder.innerHTML = s; return decoder.value; };
const encode = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br />')
  .replace(/[^\x00-\x7F]/gu, c => '&#' + c.codePointAt(0) + ';');
const attr = s => String(s).trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const caps = s => (/^\s*paid for/i.test(s) ? s.toUpperCase() : s);   // paid-for lines are always all caps
const isToken = s => /\{\{|\{%|%%|\*\|/.test(s);
const base = url => url.split('?')[0];

function split(html) {
  const parts = [];
  let at = 0, m;
  PART.lastIndex = 0;
  while ((m = PART.exec(html))) {
    if (m.index > at) parts.push({ text: true, s: html.slice(at, m.index) });
    parts.push({ text: false, s: m[0] });
    at = m.index + m[0].length;
  }
  if (at < html.length) parts.push({ text: true, s: html.slice(at) });
  return parts;
}
const get = (tag, name) => { const m = tag.match(new RegExp('\\s' + name + '="([^"]*)"', 'i')); return m ? m[1] : null; };

/* what can be changed in a template */
function parse(html) {
  const texts = new Map(), images = new Map(), links = new Set(), amounts = new Set(), counts = new Map();
  split(html).forEach(p => {
    if (p.text) {
      const key = p.s.trim();
      if (!key || isToken(key)) return;
      const shown = decode(key).replace(/\s+/g, ' ').trim();
      if (/[\p{L}\p{N}]/u.test(shown) && !/^\$\d+$/.test(shown)) texts.set(key, shown);
      return;
    }
    if (p.s.startsWith('<!') || /^<(style|script|title)/i.test(p.s)) return;
    const href = get(p.s, 'href');
    if (href) {
      (href.match(/amount=\d+/g) || []).forEach(a => amounts.add(a.slice(7)));
      if (/^https?:/i.test(href) && !isToken(href)) links.add(base(href));
    }
    if (/^<img\b/i.test(p.s)) {
      const src = get(p.s, 'src');
      if (src && !isToken(src) && !images.has(src)) images.set(src, { width: get(p.s, 'width') || '', alt: decode(get(p.s, 'alt') || '') });
    }
  });
  (html.match(HEX) || []).forEach(c => counts.set(c.toUpperCase(), (counts.get(c.toUpperCase()) || 0) + 1));
  // whites, grays and pale tints are the page itself; the rest are the client's colors
  const colorful = c => { const v = [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16)); return Math.max(...v) - Math.min(...v) > 50; };
  return {
    texts: Array.from(texts, ([key, value]) => ({ key, value })),
    images: Array.from(images, ([key, v]) => Object.assign({ key }, v)),
    links: Array.from(links),
    amounts: Array.from(amounts),
    colors: Array.from(counts.keys()).filter(colorful).sort((a, b) => counts.get(b) - counts.get(a)).slice(0, 8)
  };
}

const newUrl = (url, ops) => {
  const b = base(url), to = has(ops.page, b) ? ops.page[b] : has(ops.link, b) ? ops.link[b] : null;
  return to === null ? url : attr(base(to)) + url.slice(b.length);
};
const newAmounts = (s, ops) => s.replace(/amount=(\d+)/g, (m, n) => (has(ops.amount, n) ? 'amount=' + ops.amount[n] : m));

function tagWith(tag, ops) {
  let t = tag.replace(/(\shref=")([^"]*)(")/i, (m, a, url, z) => a + newAmounts(newUrl(url, ops), ops) + z);
  if (/^<img\b/i.test(t)) {
    const src = get(t, 'src');
    if (has(ops.width, src)) {
      const w = parseInt(ops.width[src], 10), old = get(t, 'width');
      if (w > 0 && old) t = t.replace(/(\swidth=")\d+(")/i, '$1' + w + '$2').replace(new RegExp('(width\\s*:\\s*)' + old + 'px', 'gi'), '$1' + w + 'px');
    }
    if (has(ops.image, src)) t = t.replace('src="' + src + '"', () => 'src="' + attr(ops.image[src]) + '"');
  }
  return t;
}

function textWith(segment, ops) {
  const key = segment.trim();
  if (has(ops.text, key)) return segment.replace(key, () => encode(caps(ops.text[key])));
  // button labels carry the amount too; longer text is left alone so a "$15 minimum wage" line is not rewritten
  return key.length > 60 ? segment : segment.replace(/\$(\d+)(?!\d)/g, (m, n) => (has(ops.amount, n) ? '$' + ops.amount[n] : m));
}

function apply(html, ops) {
  const out = split(html).map(p => {
    if (p.text) return textWith(p.s, ops);
    if (p.s.startsWith('<!--')) {   // Outlook-only copies of the same words and links
      let c = p.s;
      Object.keys(ops.text || {}).forEach(k => { c = c.split('>' + k + '<').join('>' + encode(caps(ops.text[k])) + '<'); });
      return c.replace(/<[a-z](?:[^>"']|"[^"]*"|'[^']*')*>/gi, t => tagWith(t, ops));
    }
    if (p.s.startsWith('<!') || /^<(style|script|title)/i.test(p.s)) return p.s;
    return tagWith(p.s, ops);
  }).join('');
  return out.replace(HEX, c => (has(ops.color, c.toUpperCase()) ? ops.color[c.toUpperCase()] : c));
}

/* the parts of a client's config that repeat what is in the template: button colors, default page, plain-text footer */
function applyConfig(config, ops) {
  const c = Object.assign({}, config);
  if (c.style && ops.color) {
    c.style = Object.assign({}, c.style);
    Object.keys(c.style).forEach(k => {
      const v = typeof c.style[k] === 'string' && c.style[k].toUpperCase();
      if (v && has(ops.color, v)) c.style[k] = ops.color[v];
    });
  }
  if (c.defaultPage) c.defaultPage = decode(newUrl(c.defaultPage, ops));
  if (c.plainFooter) {
    Object.keys(ops.text || {}).forEach(k => { c.plainFooter = c.plainFooter.split(decode(k)).join(caps(ops.text[k])); });
  }
  return c;
}

return { parse, apply, applyConfig };
})();
