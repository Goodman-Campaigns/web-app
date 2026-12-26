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
  ['medallion', 'Medallion'], ['calm', 'Calm card'], ['rally', 'Rally card'], ['banner', 'Banner'], ['sticker', 'Sticker']
];
const KEEP = ['unsub_text', 'top_unsub', 'amounts', 'monthly'];   // fields with a usual value

let layout = 'classic', mode = 'light', editing = null, own = null, timer = null, built = null, builtFor = '';   // own: a built-in template being edited
let repo = {}, repoIds = [], saved = [], likes = {}, python = null;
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
const isTyped = () => !$('client').value;                                // the name is typed in (only without the roster)
const isNew = () => isTyped() || $('client').value.startsWith('new:');   // no template yet
const platform = () => (isNew() ? $('platform').value : repo[$('client').value] ? repo[$('client').value].platform : $('platform').value);
const clientName = () => (isNew() ? $('cname').value.trim() : $('client').selectedOptions[0].textContent);
function clientId() {
  if (!isNew()) return $('client').value;
  const base = slug($('cname').value) || 'client';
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
}

function clearFields() {
  document.querySelectorAll('[data-f]').forEach(i => { if (!KEEP.includes(i.dataset.f)) i.value = ''; });
  $('wide_photo').checked = false;
  $('logo_w').value = 260;
}

function syncSwatches() {
  document.querySelectorAll('input[type=color][data-for]').forEach(sw => {
    const v = $(sw.dataset.for).value.trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) sw.value = v.toLowerCase();
  });
}

function setLayout(id) {
  layout = id;
  document.querySelectorAll('#layouts button').forEach(b => { b.classList.toggle('on', b.dataset.id === id); b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false'); });
  document.querySelectorAll('[data-only]').forEach(n => n.classList.toggle('hidden', !n.dataset.only.split(' ').includes(id)));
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
  $('title').textContent = document.title = on || editing ? 'Edit template' : isTyped() ? 'New client' : 'New template';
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
  $('cnameBox').classList.toggle('hidden', !isTyped());
  $('title').textContent = document.title = isTyped() ? 'New client' : 'New template';
  const coming = waiting.find(w => 'new:' + w.name === $('client').value);
  if (coming) { $('cname').value = coming.name; $('platform').value = coming.platform || 'sb'; }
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
  if (!repo[row.client_id]) $('cname').value = row.client_name;
  fill(form);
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
  if (!roster) add('', 'New client');   // with tuesday's roster, a new client is added there and shows up here
  const names = repoIds.map(id => [id, repo[id].name]);
  saved.forEach(r => { if (!repo[r.client_id] && !names.some(n => n[0] === r.client_id)) names.push([r.client_id, r.client_name]); });
  const have = new Set(names.map(n => clientKey(n[1])));
  waiting.forEach(w => { const k = clientKey(w.name); if (!have.has(k)) { have.add(k); names.push(['new:' + w.name, w.name]); } });
  names.sort((a, b) => a[1].localeCompare(b[1])).forEach(([id, n]) => add(id, n));
  sel.value = names.some(n => n[0] === was) ? was : '';
}

/* ---------- build and preview ---------- */
function schedule() { clearTimeout(timer); timer = setTimeout(build, 400); }

function buildOwn() {
  const key = 'own:' + own.client.id + ':' + own.templateId + ':' + JSON.stringify(own.ops);
  if (key === builtFor) return;
  const config = TemplateEdits.applyConfig(own.cfg, own.ops);
  built = { html: TemplateEdits.apply(own.html, own.ops), config,
    form: { platform: own.client.platform, nonfundraising: !!own.t, f: { website: config.defaultPage } } };
  builtFor = key;
  preview();
  say('');
}

async function build() {
  if (own) return buildOwn();
  const form = readForm(), key = JSON.stringify(form);
  if (key === builtFor) return;
  const need = [['page', 'ActBlue page'], ['logo', 'logo link'], ['bio', 'bio'], ['paid_for', 'paid-for line']].filter(([k]) => !form.f[k].trim()).map(x => x[1]);
  if (form.nonfundraising && !form.f.website.trim()) need.push('website');
  if (!form.name) need.unshift('client name');
  if (need.length) { built = null; builtFor = ''; $('frame').srcdoc = ''; say('Still needed: ' + need.join(', ') + '.'); return; }
  try {
    say('Building…');
    const web = await generator();
    form.likeConfig = likes[form.platform];
    const out = JSON.parse(web.build_json(JSON.stringify(form)));
    delete form.likeConfig;
    built = { form, html: out.html, config: out.config };
    builtFor = key;
    preview();
    say('');
  } catch (e) {
    built = null; builtFor = '';
    const lines = String(e.message || e).trim().split('\n');
    say(lines[lines.length - 1].replace(/^\w*(Error|Exception):\s*/, ''), true);
  }
}

function preview() {
  if (!built) return;
  const client = Object.assign({}, built.config, built.form.platform === 'ngp' ? { _theme: built.html } : { _template: built.html });
  if (built.form.nonfundraising) Object.assign(client, { fundraising: false, templateName: 'Non-fundraising', defaultPage: built.form.f.website });
  const draft = document.createElement('div');
  draft.innerHTML = '<p>Hi ' + client.merge.firstName + ',</p><p>This is where the email goes. <a href="' + encodeURI(client.defaultPage) + '">Links look like this.</a></p>' +
    '<p>' + (built.form.nonfundraising ? '[READ MORE]' : '[DONATE]') + '</p><p>Thank you</p>';
  const result = EmailEngine.build(client, draft, { page: client.defaultPage, fix: false, toggles: {}, imageUrls: [], imageAlts: [], imageLinks: [], imageWidths: [], imageAligns: [], imageBoxes: [], buttonOverrides: [], linkAmountOff: [] });
  $('frame').srcdoc = EmailEngine.previewDoc(client, result, mode);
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
  if (!built) return;
  if (own) return saveOwn();
  const name = $('tname').value.trim();
  if (!name) { say('Give the template a name.', true); return; }
  const taken = repo[built.form.cid] ? ['Fundraising'].concat((repo[built.form.cid].templates || []).map(t => t.name)) : [];
  if (taken.some(n => n.toLowerCase() === name.toLowerCase())) { say('This client already has a template with that name.', true); return; }
  const row = { client_id: built.form.cid, client_name: built.form.name, platform: storedPlatform(built.form.platform), name,
    fundraising: !built.form.nonfundraising, form: { structure: built.form.structure, f: built.form.f, c: built.form.c },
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
    b.type = 'button'; b.dataset.id = id; b.textContent = name;
    b.addEventListener('click', () => { setLayout(id); schedule(); });
    $('layouts').appendChild(b);
  });
  setLayout(layout);
  await EBAuth.gate();
  repoIds = await json('clients/index.json');
  await Promise.all(repoIds.map(async id => { repo[id] = await json('clients/' + id + '/config.json'); }));
  likes = { sb: await text('clients/matt/config.json'), ngp: await text('clients/kdh/config.json') };
  likes.mailchimp = likes.sb;
  saved = await TemplateStore.list();
  roster = window.EBRoster ? await EBRoster.load() : null;
  // clients with no template yet: tuesday's, then any listed only in status.json
  const listed = (await json('clients/status.json').catch(() => ({}))).missing || [];
  waiting = ((roster && roster.clients) || []).map(c => ({ name: c.name,
    platform: c.platform || (listed.find(m => clientKey(m.name) === clientKey(c.name)) || {}).platform })).concat(listed);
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
    if (own || e.target.id === 'client' || e.target.id === 'logoFile') return;   // the editor's fields report their own changes
    if (e.target.type === 'color') $(e.target.dataset.for).value = e.target.value.toUpperCase();
    else syncSwatches();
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
    if (!built) return;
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
