/* The "New template" page: one form, a live preview, and Save.
 * The layouts are built by the Python generator in tplgen/, run in the browser with Pyodide, so a template made here
 * is laid out exactly like one made from the command line. The preview is drawn by the builder's own engine. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const GEN_FILES = ['build_sb.py', 'footer_styles.py', 'looks.py', 'caps.py', 'add_client.py', 'sb_nonfundraising.py', 'web.py'];
const LAYOUTS = [
  ['classic', 'Centered'], ['side', 'Side photo'], ['framed', 'Framed'], ['amounts', 'Amount buttons'], ['badge', 'ID badge'],
  ['medallion', 'Medallion'], ['calm', 'Calm card'], ['rally', 'Rally card'], ['banner', 'Banner'], ['sticker', 'Sticker'],
  ['postcard', 'Postcard'], ['bluewave', 'Photo and slogan'], ['chicagoflag', 'Chicago flag']
];
const NEEDS_PHOTO = ['medallion', 'postcard', 'bluewave', 'chicagoflag'];
const KEEP = ['unsub_text', 'top_unsub'];   // fields with a usual value

let layout = 'classic', mode = 'light', editing = null, own = null, timer = null, built = null, builtFor = '';   // own: a built-in template being edited
let repo = {}, repoIds = [], saved = [], likes = {}, python = null, builds = 0;
let shown = null, ready = false;   // what the preview is showing, finished or not; whether Python has loaded
let roster = null, waiting = [];
const clientKey = n => (window.EBRoster ? EBRoster.norm(n) : String(n || '').toLowerCase());

const say = (text, bad) => { $('status').textContent = text || ''; $('status').classList.toggle('bad', !!bad); };
const json = async url => (await fetch(url, { cache: 'no-store' })).json();
const text = async url => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('Could not load ' + url); return r.text(); };
const slug = name => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '').slice(0, 40);

/* ---------- the generator ---------- */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load ' + src));
    document.head.appendChild(s);
  });
}
function generator() {
  if (!python) python = (async () => {
    await loadScript(PYODIDE + 'pyodide.js');
    const py = await window.loadPyodide({ indexURL: PYODIDE });
    py.FS.mkdirTree('/gen/_base');
    const v = '?v=' + Date.now();
    for (const f of GEN_FILES) py.FS.writeFile('/gen/' + f, await text('tplgen/' + f + v));
    for (const f of ['berman_base_template.html', 'berman_base_components.html']) py.FS.writeFile('/gen/_base/' + f, await text('tplgen/base/' + f + v));
    py.FS.writeFile('/gen/facts.json', '{}');   // the real facts file stays private; the form supplies everything
    py.runPython('import sys\nsys.path.insert(0, "/gen")\nimport web');
    return py.pyimport('web');
  })().catch(e => { python = null; throw e; });
  return python;
}

/* ---------- the form ---------- */
const isNew = () => $('client').value.startsWith('new:');   // no template yet
const platform = () => (isNew() ? $('platform').value : repo[$('client').value] ? repo[$('client').value].platform : $('platform').value);
const clientName = () => ($('client').selectedOptions[0] || {}).textContent || '';
function clientId() {
  if (!isNew()) return $('client').value;
  const base = slug(clientName()) || 'client';
  let id = base, n = 2;
  while (repo[id] || saved.some(r => r.client_id === id && !(editing && editing.id === r.id))) id = base + n++;
  return editing ? editing.client_id : id;
}

function readForm() {
  const f = {}, c = {};
  document.querySelectorAll('[data-f]').forEach(i => { f[i.dataset.f] = i.value; });
  document.querySelectorAll('[data-c]').forEach(i => { c[i.dataset.c] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
  return { cid: clientId(), name: clientName(), platform: platform(), structure: layout, nonfundraising: $('kind').value === 'non', f, c };
}

function fill(values) {
  document.querySelectorAll('[data-f]').forEach(i => { if (values.f && i.dataset.f in values.f) i.value = values.f[i.dataset.f]; });
  document.querySelectorAll('[data-c]').forEach(i => {
    if (!values.c || !(i.dataset.c in values.c)) return;
    if (i.type === 'checkbox') i.checked = !!values.c[i.dataset.c]; else i.value = values.c[i.dataset.c];
  });
  syncSwatches();
  paintSketches();
}

function clearFields() {
  document.querySelectorAll('[data-f]').forEach(i => { if (!KEEP.includes(i.dataset.f)) i.value = ''; });
  $('wide_photo').checked = false;
  $('logo_w').value = 260;
  buttonEdits = {}; buttonShape = '';
}

function syncSwatches() {
  document.querySelectorAll('input[type=color][data-for]').forEach(sw => {
    const v = $(sw.dataset.for).value.trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) sw.value = v.toLowerCase();
  });
}

/* ---------- layout sketches ---------- */
/* a small drawing of each footer box, in the client's colors: what goes where, not the real thing */
const INK = '#1B2733', LINE = '#AEB7C4', A = 'var(--sk-a)', B = 'var(--sk-b)', P = 'var(--sk-p)';
const box = (x, y, w, h, fill, rx = 1.5, stroke = 'none', width = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" style="fill:${fill};stroke:${stroke};stroke-width:${width}"/>`;
const bar = (x, y, w, fill = LINE, h = 2.2) => box(x, y, w, h, fill, h / 3);
const dot = (x, y, r, fill, stroke = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${fill};stroke:${stroke};stroke-width:1.2"/>`;
const person = (x, y, w, h) => dot(x + w / 2, y + h * .38, Math.min(w, h) * .18, '#8A94A6') +
  `<ellipse cx="${x + w / 2}" cy="${y + h * .8}" rx="${Math.min(w, h) * .32}" ry="${h * .17}" style="fill:#8A94A6"/>`;
const photo = (x, y, w, h, rx = 1.5, stroke = 'none') => box(x, y, w, h, '#D3DAE5', rx, stroke, 1.2) + person(x, y, w, h);
const face = (x, y, r, ring = 'none') => dot(x, y, r, '#D3DAE5', ring) + person(x - r, y - r, r * 2, r * 2);
const solid = (x, y, w, fill = A) => box(x, y, w, 7, fill);
const ghost = (x, y, w, edge = B) => box(x, y, w, 7, '#FFFFFF', 1.5, A, .7) + bar(x + .4, y + 6, w - .8, edge, 1.1);
const row = (n, x, y, w, draw) => Array.from({ length: n }, (_, i) => draw(x + i * (w / n + (n > 1 ? 2 / (n - 1) : 0)), y, w / n - 2 * (n > 1 ? 1 : 0), i)).join('');
const stars = (x, y, n, fill) => Array.from({ length: n }, (_, i) => `<text x="${x + i * 6}" y="${y}" style="fill:${fill};font:700 6px Arial">&#9733;</text>`).join('');
const spaced = (x, y, fill) => Array.from({ length: 6 }, (_, i) => bar(x + i * 6, y, 4, fill, 3)).join('');

const SKETCHES = {
  classic: () => box(6, 3, 88, 85, '#EDEFF3') + bar(6, 3, 88, B, 1.6) + face(50, 16, 9) + bar(34, 29, 32, INK, 3.4) + bar(18, 36, 64) + bar(28, 41, 44) +
    row(3, 12, 48, 76, ghost) + solid(12, 59, 76) + ghost(12, 70, 76),
  side: () => box(6, 8, 88, 66, '#FFFFFF', 2, '#D9E0E8', .8) + box(6, 8, 2.5, 66, B, 0) + bar(13, 15, 30, INK, 3.4) + bar(13, 23, 46) + bar(13, 28, 46) + bar(13, 33, 30) +
    photo(64, 14, 24, 24) + row(3, 13, 46, 75, (x, y, w, i) => (i === 1 ? solid(x, y, w) : ghost(x, y, w))) + solid(13, 58, 75),
  framed: () => box(7, 3, 86, 85, '#FFFFFF', 1, A, 1.4) + photo(13, 9, 22, 22) + bar(40, 16, 34, INK, 3.4) + bar(40, 23, 12, B, 1.4) + bar(13, 37, 74) + bar(13, 42, 44) +
    row(2, 13, 49, 74, ghost) + row(2, 13, 60, 74, ghost) + solid(13, 71, 74),
  amounts: () => box(6, 8, 88, 70, '#EDEFF3') + bar(6, 8, 88, B, 1.6) + face(50, 21, 9) + bar(34, 34, 32, INK, 3.4) + bar(18, 41, 64) + bar(28, 46, 44) +
    row(3, 12, 54, 76, ghost) + solid(12, 65, 76),
  badge: () => box(6, 6, 88, 78, '#E2E6EB', 4) + box(6, 6, 88, 11, A, 3) + bar(11, 10.5, 30, '#FFFFFF', 2.4) +
    `<path d="M13 46V31a10 10 0 0 1 20 0v15z" style="fill:#D3DAE5;stroke:#FFFFFF;stroke-width:1.6"/>` + person(13, 24, 20, 22) +
    bar(39, 25, 34, INK, 4.5) + bar(39, 34, 47) + bar(39, 39, 40) + bar(12, 51, 40) + row(2, 12, 57, 76, (x, y, w) => solid(x, y, w)) + ghost(12, 69, 76, A),
  medallion: () => bar(8, 19, 26, B, 1) + bar(66, 19, 26, B, 1) + face(50, 19, 13) + spaced(33, 39, INK) + bar(14, 49, 72) + bar(14, 54, 72) + bar(14, 59, 30) +
    row(4, 10, 68, 80, ghost),
  calm: () => box(6, 3, 88, 85, 'color-mix(in srgb, var(--sk-b) 9%, white)', 4) + photo(12, 9, 20, 20, 5) + bar(37, 17, 30, A, 3.6) + stars(70, 21.5, 1, P) +
    bar(12, 35, 74) + bar(12, 40, 40) + row(3, 12, 47, 76, (x, y, w) => solid(x, y, w)) + solid(12, 58, 76) + ghost(12, 69, 76),
  banner: () => box(7, 3, 86, 30, A, 0) + bar(13, 13, 36, '#FFFFFF', 4) + bar(13, 21, 14, P, 1.6) + photo(66, 7, 21, 21, 1) + bar(12, 40, 74) + bar(12, 45, 40) +
    row(2, 12, 53, 76, ghost) + ghost(12, 64, 37) + solid(51, 64, 37) + bar(7, 77, 86, B, 2),
  rally: () => box(7, 2, 86, 88, A, 0) + photo(13, 7, 30, 28, 0, P) + bar(48, 14, 20, P, 2.4) + bar(48, 19, 28, '#FFFFFF', 5) + bar(48, 26, 36, '#FFFFFF', 5) +
    bar(7, 40, 86, P, 1.2) + bar(13, 45, 42, '#FFFFFF', 4) + box(13, 53, 1.6, 9, P, 0) + bar(18, 54, 22, '#FFFFFF', 2.6) + bar(18, 59, 30) +
    box(13, 65, 1.6, 6, P, 0) + bar(18, 66.5, 26, '#FFFFFF', 2.6) + solid(13, 73, 74, '#FFFFFF') + solid(13, 82, 74, P),
  sticker: () => box(7, 3, 86, 85, 'color-mix(in srgb, var(--sk-b) 13%, white)', 6, B, 2.6) + face(50, 17, 10, B) + stars(42, 34, 3, B) + bar(33, 37, 34, A, 3.4) +
    bar(18, 45, 64) + bar(28, 50, 44) + row(3, 13, 58, 74, (x, y, w) => solid(x, y, w)) + solid(13, 70, 74),
  postcard: () => box(7, 3, 86, 82, '#FFFFFF', 2, A, 1.4) + photo(8, 4, 84, 34, 1) + spaced(33, 44, A) + bar(14, 53, 72) + bar(20, 58, 60) + bar(34, 63, 32) +
    ghost(12, 72, 37, A) + solid(51, 72, 37, '#2F6B48'),
  bluewave: () => box(7, 40, 86, 46, '#EDF5FB', 2) + photo(7, 3, 86, 34, 2) + box(7, 35, 86, 10, A, 0) + bar(32, 38.5, 36, '#FFFFFF', 3.2) + bar(7, 45, 86, B, 1.6) +
    bar(14, 53, 72) + bar(20, 58, 60) + bar(34, 63, 32) + ghost(12, 72, 37, A) + solid(51, 72, 37, '#1F7A43'),
  chicagoflag: () => bar(7, 5, 86, '#7EC8EE', 4) + face(23, 28, 12) + stars(40, 20, 4, '#4FA8D8') + bar(40, 24, 34, INK, 3.6) + bar(40, 32, 48) + bar(40, 37, 40) +
    bar(11, 48, 40) + row(4, 11, 57, 78, (x, y, w, i) => (i === 3 ? solid(x, y, w, '#D6476E') : ghost(x, y, w, A))) + bar(7, 73, 86, '#7EC8EE', 4)
};
const sketch = id => `<svg viewBox="0 0 100 92" aria-hidden="true">${SKETCHES[id]()}</svg>`;

/* the sketches follow whatever is in the color boxes */
function paintSketches() {
  const hex = id => (/^#[0-9a-f]{6}$/i.test($(id).value.trim()) ? $(id).value.trim() : '');
  const main = hex('accent') || '#1C3764', second = hex('second') || main;
  [['--sk-a', main], ['--sk-b', second], ['--sk-p', hex('pop') || second]].forEach(([k, v]) => $('layoutCard').style.setProperty(k, v));
}

const WIDE_PHOTO = ['postcard', 'bluewave'];   // a group photo across the top, not a headshot

/* ---------- buttons ---------- */
/* The footer's donate buttons are read out of the finished template, so every layout gets the same editor.
 * buttonEdits[layout][n] = { text, amount, monthly } for the nth button, only where something was changed. */
let buttonEdits = {}, buttonShape = '';
const LINK = /(<a\b[^>]*?\shref=")([^"]*)("[^>]*>)([\s\S]*?)(<\/a>)/g;
const unescapeHtml = s => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[^\x00-\x7F]/gu, c => '&#' + c.codePointAt(0) + ';');

function readButton(href, inner, page) {
  const token = href.match(/^%%(F?PAGE)(?:\|([^%]*))?%%$/);
  if (!token && href.split('?')[0] !== page) return null;
  const label = inner.match(/^((?:\s*<[^>]+>)*\s*)([^<]*)/);   // the words, past any opening tags
  const tail = label[2].match(/(?:\s|&nbsp;|&rarr;|\u2192)*$/)[0];       // the arrow stays where it is
  const words = label[2].slice(0, label[2].length - tail.length);
  if (!words) return null;                                     // a linked picture, not a button
  const params = token ? token[2] || '' : href.split('?')[1] || '';
  return { token: token && token[1], lead: label[1], words, rest: inner.slice(label[1].length + words.length), params,
    text: unescapeHtml(words), amount: (params.match(/amount=(\d+)/) || [])[1] || '', monthly: /recurring=1/.test(params) };
}

function buttonsIn(html, page) {
  return Array.from(html.matchAll(LINK)).map(m => readButton(m[2], m[4], page)).filter(Boolean);
}

function applyButtons(html, page, edits) {
  let n = 0;
  return html.replace(LINK, (all, open, href, mid, inner, close) => {
    const b = readButton(href, inner, page);
    if (!b) return all;
    const e = edits[n++];
    if (!e) return all;
    const sep = b.params.includes('&amp;') ? '&amp;' : '&';
    const query = [e.amount ? 'amount=' + e.amount : '', e.monthly ? 'recurring=1' : ''].concat(b.params.split(/&amp;|&/).filter(p => p && !/^(amount|recurring)=/.test(p))).filter(Boolean).join(sep);
    const to = b.token ? '%%' + b.token + (query ? '|' + query : '') + '%%' : href.split('?')[0] + (query ? '?' + query : '');
    const words = e.text.trim() && e.text !== b.text ? escapeHtml(e.text.trim()) : b.words;
    return open + to + mid + b.lead + words + b.rest + close;
  });
}

function renderButtons(list) {
  const edits = buttonEdits[layout] = buttonEdits[layout] || {};
  const shape = layout + JSON.stringify(list.map(b => [b.text, b.amount, b.monthly]));
  if (shape === buttonShape) return;                           // leave the fields alone while someone is typing in them
  buttonShape = shape;
  const box_ = $('buttons');
  box_.innerHTML = '';
  list.forEach((b, i) => {
    const now = Object.assign({ text: b.text, amount: b.amount, monthly: b.monthly }, edits[i]);
    const row = document.createElement('div'); row.className = 'row btnrow';
    row.innerHTML = `<div class="words"><label for="btn${i}">Button ${i + 1}</label><input type="text" id="btn${i}" /></div>` +
      `<div class="amt"><label for="amt${i}">Amount</label><input type="text" id="amt${i}" inputmode="numeric" /></div>` +
      `<label class="mo"><input type="checkbox" /> Monthly</label>`;
    const [words, amount, monthly] = row.querySelectorAll('input');
    words.value = now.text; amount.value = now.amount; monthly.checked = now.monthly;
    let was = now.amount;
    const changed = () => {
      const e = { text: words.value, amount: amount.value.replace(/\D/g, ''), monthly: monthly.checked };
      if (e.text === b.text && e.amount === b.amount && e.monthly === b.monthly) delete edits[i]; else edits[i] = e;
      schedule();
    };
    amount.addEventListener('input', () => {                    // "$25" in the wording follows the amount
      const to = amount.value.replace(/\D/g, '');
      if (was && to) { words.value = words.value.replace(new RegExp('\\$' + was + '(?!\\d)'), '$' + to); was = to; }
      changed();
    });
    words.addEventListener('input', changed);
    monthly.addEventListener('change', changed);
    box_.appendChild(row);
  });
}

function setLayout(id) {
  layout = id;
  document.querySelectorAll('#layouts button').forEach(b => { b.classList.toggle('on', b.dataset.id === id); b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false'); });
  document.querySelectorAll('[data-only]').forEach(n => n.classList.toggle('hidden', !n.dataset.only.split(' ').includes(id)));
  $('photoLabel').textContent = WIDE_PHOTO.includes(id) ? 'Group photo link' : 'Headshot link';
  $('headshot').placeholder = NEEDS_PHOTO.includes(id) ? '' : 'Left blank, the logo goes here';
}

/* what can be read back out of a client's current template, so a new one does not start blank */
function readTemplate(html, cfg) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const q = s => doc.querySelector(s);
  const linesOf = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('br').forEach(b => b.replaceWith('\n')); return c.textContent.split('\n').map(x => x.trim()).filter(Boolean).join('\n'); };
  const logo = q('img.header-logo') || q('.header-logo img');
  const photo = q('img.footer-portrait');
  const paid = q('.paid-for-box td') || q('.paid-for-cell');
  let address = '', mail = '';
  Array.from(doc.querySelectorAll('td.mobile-pad')).some(td => {
    if (td.querySelector('table') || !/\b[A-Z]{2} \d{5}\b/.test(td.textContent)) return false;
    const all = linesOf(td).split('\n');
    if (/mail|check/i.test(all[0])) mail = all.shift();
    address = all.join('\n');
    return true;
  });
  const color = (cfg.style || {});
  const f = { page: /actblue\.com/.test(cfg.defaultPage || '') ? cfg.defaultPage : '', logo: logo ? logo.getAttribute('src') : '',
    headshot: photo ? photo.getAttribute('src') : '', paid_for: linesOf(paid), address, mail_intro: mail };
  const site = (cfg.templates || []).find(t => t.website);
  if (site) f.website = site.website;
  const c = { accent: color.ghostBorder || color.bar || '#1C3764', second: color.ghostEdge || color.btnEdge || '', pop: color.rule || color.btnEdge || '' };
  if (logo && logo.getAttribute('width')) c.logo_w = logo.getAttribute('width');
  return { f, c };
}

const isEdit = r => !!r.form && r.form.replaces !== undefined;   // a row holding changes to a built-in template
// the saved-template table only tells whole emails ('sb') from NGP themes; the real platform is in the template's settings
const platformOf = r => (r.config && r.config.platform) || r.platform;
const storedPlatform = p => (p === 'ngp' ? 'ngp' : 'sb');
const editRow = (clientKey, templateId) => saved.find(r => r.client_id === clientKey && isEdit(r) && r.form.replaces === templateId);

/* shows either the form for a new template or the fields of the one being edited */
function showEditor(on) {
  if (!on) own = null;
  document.querySelectorAll('.new-only').forEach(n => n.classList.toggle('hidden', on));
  $('editor').classList.toggle('hidden', !on);
  $('title').textContent = document.title = on || editing ? 'Edit template' : 'New template';
  $('save').textContent = on ? 'Save changes' : 'Save template';
}

async function editBuiltIn(templateId) {
  const cfg = repo[$('client').value];
  if (!cfg) return;
  const t = templateId ? (cfg.templates || []).find(x => x.id === templateId) : null;
  if (templateId && !t) return;
  try {
    let html = await text('clients/' + cfg.id + '/' + (t ? t.template : cfg.output.theme || cfg.output.template));
    let shown = cfg;
    if (t) {   // another template starts from the file plus whatever has been changed on the default one
      const main = editRow(cfg.id, ''), ops = main ? main.form.ops || {} : {};
      html = TemplateEdits.apply(html, ops);
      shown = TemplateEdits.applyConfig(Object.assign({}, cfg, { defaultPage: t.website, plainFooter: t.plainFooter }), ops);
    }
    const row = editRow(cfg.id, templateId || '');
    editing = null;
    own = { client: cfg, t, templateId: templateId || '', name: t ? t.name : 'Fundraising', html, row,
      cfg: shown,
      ops: row ? JSON.parse(JSON.stringify(row.form.ops || {})) : {} };
    built = null; builtFor = '';
    showEditor(true);
    renderEditor();
    renderCurrent();
    schedule();
  } catch (e) { say(e.message, true); }
}

/* one field per thing in the template; a field left at its original value is not a change */
function field(card, label, kind, key, original, type) {
  const wrap = document.createElement('div');
  if (label) { const l = document.createElement('label'); l.textContent = label; wrap.appendChild(l); }
  const input = document.createElement(type === 'long' ? 'textarea' : 'input');
  if (type !== 'long') input.type = 'text';
  input.value = own.ops[kind] && key in own.ops[kind] ? own.ops[kind][key] : original;
  input.setAttribute('aria-label', label || original.slice(0, 60));
  if (!label) input.style.marginTop = '8px';
  const changed = () => {
    const ops = own.ops[kind] = own.ops[kind] || {};
    if (input.value === original || (kind !== 'text' && !input.value.trim())) delete ops[key]; else ops[key] = input.value;
    if (!Object.keys(ops).length) delete own.ops[kind];
    schedule();
  };
  input.addEventListener('input', changed);
  wrap.appendChild(input);
  if (type === 'color') {
    const row = document.createElement('div'); row.className = 'color';
    const swatch = document.createElement('input'); swatch.type = 'color'; swatch.value = input.value.toLowerCase(); swatch.setAttribute('aria-label', (label || original) + ' picker');
    swatch.addEventListener('input', e => { e.stopPropagation(); input.value = swatch.value.toUpperCase(); changed(); });
    input.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(input.value)) swatch.value = input.value.toLowerCase(); });
    row.appendChild(swatch); row.appendChild(input); wrap.appendChild(row);
  }
  card.appendChild(wrap);
  return wrap;
}

function renderEditor() {
  const box = $('editor'), found = TemplateEdits.parse(own.html);
  box.innerHTML = '';
  const card = title => {
    const c = document.createElement('div'); c.className = 'card';
    const h = document.createElement('h2'); h.textContent = title; c.appendChild(h);
    box.appendChild(c);
    return c;
  };
  const text1 = card('Wording');
  found.texts.forEach(t => field(text1, '', 'text', t.key, t.value, t.value.length > 55 ? 'long' : ''));
  const links = card('Links');
  const page = (own.cfg.defaultPage || '').split('?')[0];
  if (page) field(links, own.t ? 'Website' : 'ActBlue page', 'page', page, page);
  found.links.filter(u => u !== page).forEach(u => field(links, 'Link', 'link', u, u));
  if (found.images.length) {
    const pics = card('Pictures');
    found.images.forEach(i => {
      const row = document.createElement('div'); row.className = 'row';
      pics.appendChild(row);
      field(row, i.alt || i.key.split('/').pop(), 'image', i.key, i.key).style.flex = '3 1 220px';
      if (i.width) field(row, 'Width', 'width', i.key, i.width).style.flex = '1 1 80px';
    });
  }
  if (found.amounts.length) {
    const amounts = card('Amounts');
    const row = document.createElement('div'); row.className = 'row';
    amounts.appendChild(row);
    found.amounts.forEach(n => field(row, '$' + n, 'amount', n, n).style.flex = '1 1 80px');
  }
  if (found.colors.length) {
    const colors = card('Colors');
    const row = document.createElement('div'); row.className = 'row';
    colors.appendChild(row);
    found.colors.forEach(c => field(row, c, 'color', c, c, 'color'));
  }
}

async function restore(row) {
  if (!confirm('Put back the original template for everyone?')) return;
  try {
    await TemplateStore.remove(row.id);
    saved = saved.filter(r => r.id !== row.id);
    await editBuiltIn(row.form.replaces);
    say('The original is back.');
  } catch (e) { say(e.message, true); }
}

function backTo(id) { $('back').href = id ? 'index.html?client=' + encodeURIComponent(id) : 'index.html'; }

async function chooseClient() {
  editing = null;
  showEditor(false);
  built = null; builtFor = '';
  clearFields();
  backTo(isNew() ? '' : $('client').value);
  $('newClient').classList.toggle('hidden', !isNew());
  $('title').textContent = document.title = 'New template';
  $('tname').value = isNew() ? 'Fundraising' : '';
  const cfg = repo[$('client').value];
  if (cfg) {
    $('platform').value = cfg.platform;
    try {
      const file = cfg.output.theme || cfg.output.template;
      fill(readTemplate(await text('clients/' + cfg.id + '/' + file), cfg));
    } catch (e) { say(e.message, true); }
  } else {
    const latest = saved.filter(r => r.client_id === $('client').value && !isEdit(r)).pop();
    if (latest) { $('platform').value = platformOf(latest); fill(latest.form); $('tname').value = ''; }
  }
  // which CRM they are on comes from tuesday; the choice is only open where tuesday has none
  const known = waiting.find(w => clientKey(w.name) === clientKey(clientName()));
  if (!cfg && known && known.platform) $('platform').value = known.platform;
  else if (isNew()) $('platform').value = 'sb';
  $('platform').disabled = !!(known && known.platform);
  if (!$('signoff').value) $('signoff').value = clientName();   // the ID badge prints it, so show what it will say
  renderCurrent();
  schedule();
}

function editSaved(row) {
  editing = row;
  showEditor(false);
  built = null; builtFor = '';
  clearFields();
  const form = row.form || {};
  setLayout(form.structure || 'classic');
  $('tname').value = row.name;
  $('kind').value = row.fundraising ? 'fund' : 'non';
  $('platform').value = platformOf(row);
  fill(form);
  buttonEdits[layout] = JSON.parse(JSON.stringify(form.buttons || {}));
  renderCurrent();
  schedule();
}

function renderCurrent() {
  const list = $('current'), id = $('client').value;
  list.innerHTML = '';
  const rows = [];
  if (repo[id]) rows.push({ name: 'Fundraising', builtIn: '' }, ...(repo[id].templates || []).map(t => ({ name: t.name, builtIn: t.id })));
  saved.filter(r => !isEdit(r) && (r.client_id === id || (editing && r.client_id === editing.client_id))).forEach(r => rows.push({ name: r.name, row: r }));
  rows.sort((a, b) => a.name.localeCompare(b.name)).forEach(item => {
    const li = document.createElement('li'), label = document.createElement('span');
    const open = item.row ? editing && item.row.id === editing.id : own && own.templateId === item.builtIn;
    label.textContent = item.name + (open ? ' (editing)' : '');
    li.appendChild(label);
    let actions;
    if (item.row) actions = [['Edit', () => editSaved(item.row)], ['Delete', () => removeSaved(item.row)]];
    else {
      const changed = editRow(id, item.builtIn);
      actions = [['Edit', () => editBuiltIn(item.builtIn)]].concat(changed ? [['Restore original', () => restore(changed)]] : []);
    }
    actions.forEach(([t, fn]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ghost small'; b.textContent = t;
      b.addEventListener('click', fn);
      li.appendChild(b);
    });
    list.appendChild(li);
  });
}

async function removeSaved(row) {
  if (!confirm('Delete the template "' + row.name + '" for everyone?')) return;
  try {
    await TemplateStore.remove(row.id);
    saved = saved.filter(r => r.id !== row.id);
    if (editing && editing.id === row.id) editing = null;
    listClients();
    renderCurrent();
  } catch (e) { say(e.message, true); }
}

function listClients() {
  const sel = $('client'), was = sel.value;
  sel.innerHTML = '';
  const add = (value, label) => { const o = document.createElement('option'); o.value = value; o.textContent = label; sel.appendChild(o); };
  const names = repoIds.map(id => [id, repo[id].name]);
  saved.forEach(r => { if (!repo[r.client_id] && !names.some(n => n[0] === r.client_id)) names.push([r.client_id, r.client_name]); });
  const have = new Set(names.map(n => clientKey(n[1])));
  waiting.forEach(w => { const k = clientKey(w.name); if (!have.has(k)) { have.add(k); names.push(['new:' + w.name, w.name]); } });
  names.sort((a, b) => a[1].localeCompare(b[1])).forEach(([id, n]) => add(id, n));
  sel.value = names.some(n => n[0] === was) ? was : '';
}

/* ---------- build and preview ---------- */
/* Until the required fields are in, each blank shows what belongs there. Nothing with a stand-in is saved or copied. */
function standIns(form) {
  const picture = name => new URL('img/stand-in-' + name + '.svg', location.href).href;
  return {
    page: 'https://secure.actblue.com/donate/x', website: 'https://example.org',
    logo: picture('logo'), headshot: NEEDS_PHOTO.includes(form.structure) ? picture(WIDE_PHOTO.includes(form.structure) ? 'photo' : 'headshot') : '',
    head: 'This is the heading', bio: 'This is the bio. It says who you are and why you are asking, in two or three sentences.',
    mail_intro: 'This is the mail-a-check line', address: 'This is the mailing address', paid_for: 'This is the paid-for line',
    rally_title: 'This is the title', rally_head: 'This is the headline', rally_points: 'Point one: this is the first point\nPoint two: this is the second point'
  };
}

function schedule() { clearTimeout(timer); timer = setTimeout(build, 150); }

/* what Save and Copy wait for */
function needed(form) {
  const need = [['page', 'ActBlue page'], ['logo', 'logo link'], ['bio', 'bio'], ['paid_for', 'paid-for line']].filter(([k]) => !form.f[k].trim());
  if (form.nonfundraising && !form.f.website.trim()) need.push(['website', 'website']);
  if (NEEDS_PHOTO.includes(form.structure) && !form.f.headshot.trim()) need.push(['headshot', 'photo link']);
  if (!form.name) need.unshift(['client', 'client']);
  return need;
}
/* marks the empty fields and takes you to the first one */
function pointOut(need, verb) {
  document.querySelectorAll('.missing').forEach(n => n.classList.remove('missing'));
  need.forEach(([id]) => $(id).classList.add('missing'));
  $(need[0][0]).scrollIntoView({ block: 'center', behavior: 'smooth' });
  $(need[0][0]).focus({ preventScroll: true });
  const names = need.map(n => 'the ' + n[1]), last = names.pop();
  say('Add ' + (names.length ? names.join(', ') + ' and ' : '') + last + ' to ' + verb + '.', true);
}

function buildOwn() {
  const key = 'own:' + own.client.id + ':' + own.templateId + ':' + JSON.stringify(own.ops);
  if (key === builtFor) return;
  const config = TemplateEdits.applyConfig(own.cfg, own.ops);
  built = { html: TemplateEdits.apply(own.html, own.ops), config,
    form: { platform: own.client.platform, nonfundraising: !!own.t, f: { website: config.defaultPage } } };
  builtFor = key;
  preview(built);
  say('');
}

async function build() {
  if (own) return buildOwn();
  const form = readForm(), key = JSON.stringify([form, buttonEdits[layout]]);
  if (key === builtFor) return;
  const turn = ++builds;
  const need = needed(form);
  if (need.length) { built = null; builtFor = ''; }
  try {
    if (!ready) say('Loading the preview…');
    const web = await generator();
    ready = true;
    if (turn !== builds) return;                               // the form moved on while Python was loading
    const facts = Object.assign({}, form.f);
    if (need.length) Object.entries(standIns(form)).forEach(([k, v]) => { if (!(facts[k] || '').trim()) facts[k] = v; });
    const out = JSON.parse(web.build_json(JSON.stringify(Object.assign({}, form, { name: form.name || 'Client', f: facts, likeConfig: likes[form.platform] }))));
    const page = facts.page.trim().split('?')[0];
    renderButtons(buttonsIn(out.html, page));
    const result = { form: Object.assign({}, form, { f: facts }), html: applyButtons(out.html, page, buttonEdits[layout]), config: out.config };
    const bare = !NEEDS_PHOTO.includes(form.structure) && !form.f.headshot.trim();
    result.spot = bare ? facts.logo.trim() : '';              // the preview marks where a headshot would go
    preview(result);
    say('');
    if (need.length) return;
    built = result;
    builtFor = key;
  } catch (e) {
    built = shown = null; builtFor = '';
    blankFrame();
    const lines = String(e.message || e).trim().split('\n');
    say(lines[lines.length - 1].replace(/^\w*(Error|Exception):\s*/, ''), true);
  }
}

function preview(next) {
  if (next) shown = next;
  if (!shown) return;
  const client = Object.assign({}, shown.config, shown.form.platform === 'ngp' ? { _theme: shown.html } : { _template: shown.html });
  if (shown.form.nonfundraising) Object.assign(client, { fundraising: false, templateName: 'Non-fundraising', defaultPage: shown.form.f.website });
  const draft = document.createElement('div');
  draft.innerHTML = '<p>Hi ' + client.merge.firstName + ',</p><p>This is where the email goes. <a href="' + encodeURI(client.defaultPage) + '">Links look like this.</a></p>' +
    (shown.form.nonfundraising ? '<p>[READ MORE]</p>' : '<p>[DONATE]</p><p>[ABX]</p>') + '<p>Thank you</p>';
  const result = EmailEngine.build(client, draft, { page: client.defaultPage, fix: false, toggles: {}, imageUrls: [], imageAlts: [], imageLinks: [], imageWidths: [], imageAligns: [], imageBoxes: [], buttonOverrides: [], linkAmountOff: [] });
  paint(EmailEngine.previewDoc(client, result, mode));
}

/* Changes are swapped into the page already in the frame: a reload would jump to the top and flash the pictures. */
function paint(source) {
  const frame = $('frame');
  if (!frame.dataset.loaded) {
    frame.onload = () => { if (frame.srcdoc) { frame.dataset.loaded = '1'; markSpot(); } };
    frame.srcdoc = source;
    return;
  }
  const doc = frame.contentDocument, next = new DOMParser().parseFromString(source, 'text/html'), root = doc.documentElement;
  Array.from(root.attributes).forEach(a => root.removeAttribute(a.name));
  Array.from(next.documentElement.attributes).forEach(a => root.setAttribute(a.name, a.value));
  doc.head.innerHTML = next.head.innerHTML;
  doc.body.replaceWith(doc.adoptNode(next.body));
  markSpot();
}
function blankFrame() {
  delete $('frame').dataset.loaded;
  $('frame').srcdoc = '';
}

/* With no headshot the logo sits in the footer. In the preview only, that spot says what else can go there. */
function markSpot() {
  if (!shown || !shown.spot) return;
  const doc = $('frame').contentDocument;
  const logos = Array.from(doc.images).filter(i => i.getAttribute('src') === shown.spot);
  if (logos.length < 2) return;                                // the first is the header
  const img = logos[logos.length - 1], tag = doc.createElement('span'), side = img.style.cssFloat;
  img.style.outline = '2px dashed #E8590C';
  img.style.outlineOffset = '4px';
  tag.textContent = 'Logo until you add a headshot';
  tag.setAttribute('style', 'display:block;margin:10px auto 6px;font:700 12px/1.3 Arial,sans-serif;letter-spacing:0;color:#E8590C;text-align:center;' +
    (side ? 'float:' + side + ';clear:' + side + ';width:' + img.getAttribute('width') + 'px;' : ''));
  (img.closest('a') || img).after(tag);                   // outside the link, or it is underlined
}

/* ---------- colors from the logo ---------- */
function colorsOf(img) {
  const w = 160, h = Math.max(1, Math.round(img.naturalHeight * w / img.naturalWidth));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;   // throws when the picture's host does not allow reading it
  const found = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], gr = data[i + 1], b = data[i + 2];
    if (data[i + 3] < 200 || Math.min(r, gr, b) > 225) continue;
    const key = (r >> 5) + ',' + (gr >> 5) + ',' + (b >> 5);
    const x = found.get(key) || [0, 0, 0, 0];
    x[0] += r; x[1] += gr; x[2] += b; x[3]++;
    found.set(key, x);
  }
  const top = Array.from(found.values()).sort((a, b) => b[3] - a[3]).map(x => [x[0] / x[3], x[1] / x[3], x[2] / x[3], x[3]]).filter((x, i, all) => x[3] > all[0][3] * 0.03);
  if (!top.length) throw new Error('No colors found in that picture.');
  const light = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const main = top.filter(c => light(c) < 130)[0] || top.slice().sort((a, b) => light(a) - light(b))[0];
  // blacks and grays in a logo are usually lettering, so a real color wins over them
  const colorful = c => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 50;
  const ranked = top.filter(colorful).concat(top.filter(c => !colorful(c)));
  const second = ranked.find(c => far(c, main) > 90);
  const pop = second && ranked.find(c => far(c, main) > 90 && far(c, second) > 90);
  return { accent: hex(main), second: second ? hex(second) : '', pop: pop ? hex(pop) : second ? hex(second) : '' };
}

function useColors(src, revoke) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  const failed = () => { $('logoFileRow').classList.remove('hidden'); say('That host will not let the page read the logo. Choose the logo file instead.', true); };
  img.onload = () => {
    try { fill({ c: colorsOf(img) }); say(''); schedule(); } catch (e) { if (revoke) say(e.message, true); else failed(); }
    if (revoke) URL.revokeObjectURL(src);
  };
  img.onerror = () => (revoke ? say('Could not open that file.', true) : failed());
  img.src = src;
}

/* ---------- save ---------- */
async function saveOwn() {
  const changed = Object.keys(own.ops).length > 0;
  if (!changed && !own.row) { say('Nothing has been changed.'); return; }
  try {
    $('save').disabled = true;
    if (!changed) await TemplateStore.remove(own.row.id);
    else await TemplateStore.save({ client_id: own.client.id, client_name: own.client.name, platform: storedPlatform(own.client.platform),
      name: own.name, fundraising: !own.t, form: { replaces: own.templateId, ops: own.ops }, config: built.config, html: built.html }, own.row && own.row.id);
    saved = await TemplateStore.list();
    own.row = editRow(own.client.id, own.templateId);
    renderCurrent();
    say('Saved.' + (own.client.platform === 'ngp' ? ' Copy the code and update the template in NGP.' : ''));
  } catch (e) { say(e.message, true); }
  finally { $('save').disabled = false; }
}

async function save() {
  clearTimeout(timer);
  await build();
  if (!built) { if (!own && needed(readForm()).length) pointOut(needed(readForm()), 'save'); return; }
  if (own) return saveOwn();
  const name = $('tname').value.trim();
  if (!name) { say('Give the template a name.', true); return; }
  const taken = repo[built.form.cid] ? ['Fundraising'].concat((repo[built.form.cid].templates || []).map(t => t.name)) : [];
  if (taken.some(n => n.toLowerCase() === name.toLowerCase())) { say('This client already has a template with that name.', true); return; }
  const row = { client_id: built.form.cid, client_name: built.form.name, platform: storedPlatform(built.form.platform), name,
    fundraising: !built.form.nonfundraising, form: { structure: built.form.structure, f: built.form.f, c: built.form.c, buttons: buttonEdits[built.form.structure] || {} },
    config: built.config, html: built.html };
  try {
    $('save').disabled = true;
    const id = await TemplateStore.save(row, editing && editing.id);
    saved = await TemplateStore.list();
    editing = saved.find(r => r.id === id) || null;
    listClients();
    $('client').value = row.client_id;
    $('newClient').classList.toggle('hidden', !isNew());
    backTo(row.client_id);
    renderCurrent();
    say('Saved.' + (row.platform === 'ngp' ? ' Copy the code and save it as a template in NGP.' : ''));
  } catch (e) { say(e.message, true); }
  finally { $('save').disabled = false; }
}

async function init() {
  LAYOUTS.forEach(([id, name]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.id = id;
    b.innerHTML = sketch(id) + '<span></span>';
    b.lastChild.textContent = name;
    b.addEventListener('click', () => { setLayout(id); schedule(); });
    $('layouts').appendChild(b);
  });
  setLayout(layout);
  paintSketches();
  generator().catch(() => {});                                 // start Python now, so the first preview is quick
  await EBAuth.gate();
  repoIds = await json('clients/index.json');
  const [, sb, ngp, list, board] = await Promise.all([
    Promise.all(repoIds.map(async id => { repo[id] = await json('clients/' + id + '/config.json'); })),
    text('clients/matt/config.json'), text('clients/kdh/config.json'),
    TemplateStore.list(), window.EBRoster ? EBRoster.load() : null]);
  likes = { sb, ngp, mailchimp: sb };
  saved = list; roster = board;
  waiting = (roster && roster.clients) || [];   // tuesday's clients, with the CRM each is on
  listClients();
  const query = new URLSearchParams(location.search), name = query.get('name');
  const named = name && Array.from($('client').options).find(o => clientKey(o.textContent) === clientKey(name));
  const wanted = named ? named.value : query.get('client');
  if (wanted && Array.from($('client').options).some(o => o.value === wanted)) $('client').value = wanted;

  $('client').addEventListener('change', chooseClient);
  // the suggested name follows the type until someone types their own
  $('kind').addEventListener('change', () => {
    if (/^(non-)?fundraising$/i.test($('tname').value)) $('tname').value = $('kind').value === 'non' ? 'Non-fundraising' : 'Fundraising';
  });
  $('form').addEventListener('input', e => {
    e.target.classList.remove('missing');
    if (own || e.target.id === 'client' || e.target.id === 'logoFile') return;   // the editor's fields report their own changes
    if (e.target.type === 'color') $(e.target.dataset.for).value = e.target.value.toUpperCase();
    else syncSwatches();
    paintSketches();
    schedule();
  });
  $('fromLogo').addEventListener('click', () => { const u = $('logo').value.trim(); if (u) useColors(u + (u.includes('?') ? '&' : '?') + 'colors=1'); else $('logoFileRow').classList.remove('hidden'); });
  $('logoFile').addEventListener('change', () => { const f = $('logoFile').files[0]; if (f) useColors(URL.createObjectURL(f), true); });
  $('modeSeg').addEventListener('click', e => {
    if (!e.target.dataset.m) return;
    mode = e.target.dataset.m;
    document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    preview();
  });
  $('copy').addEventListener('click', async () => {
    clearTimeout(timer);
    await build();
    if (!built) { if (!own && needed(readForm()).length) pointOut(needed(readForm()), 'copy'); return; }
    try { await navigator.clipboard.writeText(built.html); say('Copied.'); } catch (e) { say('Could not copy: ' + e.message, true); }
  });
  $('save').addEventListener('click', save);
  await chooseClient();
  const row = saved.find(r => r.id === query.get('row'));
  if (row) editSaved(row);
  else if (query.has('edit')) await editBuiltIn(query.get('edit'));
  if (!own) generator().catch(e => say(e.message, true));   // start loading early, so the first preview is quick
}

init().catch(e => say(e.message, true));
})();
