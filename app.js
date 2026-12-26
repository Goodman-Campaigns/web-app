(function () {
'use strict';
const $ = id => document.getElementById(id);
const clients = {};
let current = null;
let pageTyped = false, pageAuto = false, pageDirty = false;
const imageUrls = [];
const imageAlts = [];
const imageLinks = [];
const imageWidths = [];
const imageAligns = [];
const imageBoxes = [];
const buttonOv = [];
const linkAmountOff = [];
let previewMode = 'light';
let footerOverride = false;
let ptOverride = null;   // preview text typed into the Preview text box (Switchboard only); a new paste clears it
const resetImages = () => { ptOverride = null; imageUrls.length = 0; imageAlts.length = 0; imageLinks.length = 0; imageWidths.length = 0; imageAligns.length = 0; imageBoxes.length = 0; buttonOv.length = 0; linkAmountOff.length = 0; };
let timer = null;
let last = null;

async function loadClient(id) {
  const base = 'clients/' + id + '/';
  const cfg = await (await fetch(base + 'config.json', { cache: 'no-store' })).json();
  try {
    const ov = localStorage.getItem('eb_cfg_' + id);
    if (ov) { Object.assign(cfg, JSON.parse(ov)); cfg._local = true; }
  } catch (e) { /* ignore */ }
  if (cfg.output.template) cfg._template = await (await fetch(base + cfg.output.template, { cache: 'no-store' })).text();
  if (cfg.output.theme) cfg._theme = await (await fetch(base + cfg.output.theme, { cache: 'no-store' })).text();
  try {
    const t = localStorage.getItem('eb_tpl_' + id);
    if (t) { if (cfg.output.template) cfg._template = t; if (cfg.output.theme) cfg._theme = t; cfg._local = true; }
  } catch (e) { /* ignore */ }
  for (const t of cfg.templates || []) t._html = await (await fetch(base + t.template, { cache: 'no-store' })).text();
  clients[id] = cfg;
  return cfg;
}

/* a template staff saved from the "New template" page: it brings its own look, the client keeps its habits */
function savedTemplate(base, row) {
  const look = {};
  ['output', 'style', 'toggles', 'plainFooter', 'defaultPage', 'platform'].forEach(k => { if (row.config[k] !== undefined) look[k] = row.config[k]; });
  const c = Object.assign({}, base || row.config, look, { id: row.client_id, name: base ? base.name : row.client_name, templateId: 'saved-' + row.id, templateName: row.name, _rowId: row.id });
  delete c._template; delete c._theme;
  c[row.platform === 'ngp' ? '_theme' : '_template'] = row.html;
  if (!row.fundraising) Object.assign(c, {
    fundraising: false, defaultPage: row.form.f.website, refcode: { mode: 'strip' },
    buttons: Object.assign({}, c.buttons, { single: 'LEARN MORE &rarr;' })
  });
  return c;
}

const isEdit = r => !!r.form && r.form.replaces !== undefined;   // changes to a template that is in clients/

/* puts staff's changes onto a built-in template; its wording, pictures and colors change, its layout does not.
 * Changes to the default template carry over to the client's other templates, which share its footer and colors. */
function applyEdit(base, row) {
  const ops = row.form.ops || {}, key = base.output.theme ? '_theme' : '_template';
  const change = t => {
    const cfg = TemplateEdits.applyConfig(Object.assign({}, base, { defaultPage: t.website, plainFooter: t.plainFooter, style: t.style || base.style }), ops);
    Object.assign(t, { _html: TemplateEdits.apply(t._html, ops), website: cfg.defaultPage, plainFooter: cfg.plainFooter });
    return cfg;
  };
  if (!row.form.replaces) {
    (base.templates || []).filter(t => t._html).forEach(change);
    const cfg = TemplateEdits.applyConfig(base, ops);
    Object.assign(base, { style: cfg.style, defaultPage: cfg.defaultPage, plainFooter: cfg.plainFooter });
    base[key] = TemplateEdits.apply(base[key], ops);
    return;
  }
  const t = (base.templates || []).find(x => x.id === row.form.replaces);
  if (t && t._html) t.style = change(t).style;
}

/* adds saved templates to their clients; a client that only exists as saved templates is added to the list */
function addSaved(rows, ids) {
  // the default's changes first: a change made to one of the other templates is on top of them, and wins
  rows.filter(isEdit).sort((a, b) => (a.form.replaces ? 1 : 0) - (b.form.replaces ? 1 : 0))
    .forEach(r => { if (clients[r.client_id]) applyEdit(clients[r.client_id], r); });
  const byClient = {};
  rows.filter(r => !isEdit(r)).forEach(r => (byClient[r.client_id] = byClient[r.client_id] || []).push(r));
  Object.keys(byClient).forEach(id => {
    let list = byClient[id];
    if (!clients[id]) {
      const first = list.find(r => r.fundraising) || list[0];
      clients[id] = Object.assign(savedTemplate(null, first), { templateId: '', baseName: first.name, templates: [], _savedOnly: true });
      list = list.filter(r => r !== first);
      ids.push(id);
      const o = document.createElement('option'); o.value = id; o.textContent = clients[id].name; $('client').appendChild(o);
    }
    clients[id].templates = (clients[id].templates || []).concat(list.map(r => ({ id: 'saved-' + r.id, name: r.name, row: r })));
  });
}

/* a client can have more than one template */
function withTemplate(id, templateId) {
  const base = clients[id];
  const t = (base.templates || []).find(x => x.id === templateId);
  if (!t) return base;
  if (t.row) return savedTemplate(base, t.row);
  return Object.assign({}, base, {
    [base.output.theme ? '_theme' : '_template']: t._html, templateId: t.id, templateName: t.name, fundraising: false, style: t.style || base.style,
    defaultPage: t.website, plainFooter: t.plainFooter, refcode: { mode: 'strip' },
    buttons: Object.assign({}, base.buttons, { single: 'LEARN MORE &rarr;' })
  });
}

function renderTemplateMenu() {
  const extra = current.templates || [];
  const menu = $('tplMenu');
  const list = $('tplList');
  menu.open = false;
  list.innerHTML = '';
  const column = cls => { const d = document.createElement('div'); d.className = cls; list.appendChild(d); return d; };
  const have = column('tplcol tplhave'), actions = column('tplcol');
  const first = current.baseName || 'Fundraising';
  $('tplLabel').textContent = current.templateId ? current.templateName : first;
  [{ id: '', name: first }].concat(extra).sort((a, b) => a.name.localeCompare(b.name)).forEach(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = t.name;
    const on = (current.templateId || '') === t.id;
    b.className = on ? 'on' : '';
    b.setAttribute('aria-current', on ? 'true' : 'false');
    b.addEventListener('click', () => pickTemplate(t.id));
    have.appendChild(b);
  });
  const change = document.createElement('a');
  change.href = 'templates.html?client=' + encodeURIComponent(current.id)
    + (current._rowId ? '&row=' + encodeURIComponent(current._rowId) : '&edit=' + encodeURIComponent(current.templateId || ''));
  change.textContent = 'Edit template';
  actions.appendChild(change);
  const add = document.createElement('a');
  add.href = 'templates.html?client=' + encodeURIComponent(current.id);
  add.textContent = 'New template';
  actions.appendChild(add);
}

function pickTemplate(templateId) {
  current = withTemplate(current.id, templateId);
  pageTyped = false; pageAuto = false; pageDirty = false; footerOverride = false;
  renderClientControls(); schedule();
}

function renderClientControls() {
  const c = current;
  $('plainBtn').classList.toggle('hidden', c.platform !== 'sb');
  $('adminLink').href = c._savedOnly ? 'admin.html' : 'admin.html?client=' + encodeURIComponent(c.id);
  if (!pageDirty) $('page').value = c.defaultPage;
  renderTemplateMenu();
  $('recurring').closest('label').classList.toggle('hidden', c.fundraising === false);
  $('refWrap').classList.toggle('hidden', (c.refcode || {}).mode !== 'append');
  $('htmlLabel').textContent = c.output.mode === 'body' ? 'Body HTML (paste into the email source)' : 'Full email HTML';
  const checks = $('checks');
  Array.from(checks.querySelectorAll('.toggle')).forEach(n => n.remove());
  (c.toggles || []).forEach(t => {
    const l = document.createElement('label');
    l.className = 'toggle';
    l.innerHTML = '<input type="checkbox" data-toggle="' + t.id + '"' + (t.default ? ' checked' : '') + ' /> ' + t.label;
    checks.appendChild(l);
    l.querySelector('input').addEventListener('change', schedule);
  });
}

function schedule() { clearTimeout(timer); timer = setTimeout(run, 250); }

function run() {
  if (!current) return;
  const draft = $('draft');
  if (!draft.textContent.trim() && !draft.querySelector('img')) { clearOutputs(); return; }
  const toggles = {};
  document.querySelectorAll('[data-toggle]').forEach(i => { toggles[i.dataset.toggle] = i.checked; });
  const probe = document.createElement('div');
  probe.innerHTML = draft.innerHTML;
  const opts = {
    fix: $('fix').checked, recurring: $('recurring').checked && current.fundraising !== false, page: $('page').value, refcode: $('refcode').value.trim(), toggles,
    footerOverride, previewOverride: ptOverride,
    linkAmountOff: linkAmountOff.slice(),
    buttonOverrides: buttonOv.map(o => Object.assign({}, o)),
    imageUrls: imageUrls.slice(), imageAlts: imageAlts.slice(), imageLinks: imageLinks.slice(), imageWidths: imageWidths.slice(), imageAligns: imageAligns.slice(), imageBoxes: imageBoxes.slice()
  };
  let result;
  try {
    result = EmailEngine.build(current, probe, opts);
    if (platOf(current) !== current.platform) result.warnings.push('tuesday has this client on ' + platLabel(platOf(current)) + '; this template is for ' + platLabel(current.platform) + '.');
  } catch (e) {
    console.error(e);
    $('notes').innerHTML = '<div class="note warn"><b>Something went wrong</b>' + String(e.message || e) + '</div>';
    return;
  }
  // the draft links to a specific donate page: put it in the Link box and build again with it
  const found = result.detectedLink || '';
  if (!pageTyped && found && $('page').value.trim() !== found) {
    $('page').value = found; pageDirty = true; pageAuto = true; footerOverride = false;
    run();
    return;
  }
  if (!pageTyped && pageAuto && !found) {
    pageAuto = false; pageDirty = false; $('page').value = current.defaultPage; footerOverride = false;
    run();
    return;
  }
  last = result;
  show(result);
}

/* Sender, subject and preview text each sit in their own box, so one is never pasted as another. */
function outRows(containerId, label, values, setUp) {
  const box = $(containerId);
  box.innerHTML = '';
  const list = values && values.length ? values : [''];
  const head = document.createElement('div');
  head.className = 'head';
  head.innerHTML = '<label></label>';
  head.firstChild.textContent = list.length > 1 ? label + ' (' + list.length + ' options)' : label;
  box.appendChild(head);
  list.forEach((v, i) => {
    const row = document.createElement('div');
    row.className = 'outrow';
    row.innerHTML = (list.length > 1 ? '<span class="optnum">' + (i + 1) + '</span>' : '') + '<input type="text" readonly />';
    const input = row.querySelector('input');
    input.value = v;
    input.setAttribute('aria-label', label + (list.length > 1 ? ' option ' + (i + 1) : ''));
    setUp(row, input, i);
    box.appendChild(row);
  });
}
function addCopy(row, input) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Copy';
  b.addEventListener('click', e => copy(input.value, e.target));
  row.appendChild(b);
}
function copyRows(containerId, label, values) { outRows(containerId, label, values, addCopy); }

/* Preview text: on Switchboard it goes into the email's code, so there is nothing to copy and the first one can be edited here. */
function previewRows(values) {
  const sb = !!(current && current.platform === 'sb');
  const first = $('previews').querySelector('input');
  if (sb && first && document.activeElement === first) return;   // keep the cursor while typing
  outRows('previews', 'Preview text', values, (row, input, i) => {
    if (!sb) { addCopy(row, input); return; }
    if (i === 0) { input.readOnly = false; input.addEventListener('input', () => { ptOverride = input.value; schedule(); }); }
  });
}

function clearOutputs() {
  $('meta').textContent = '';
  copyRows('senders', 'Sender name', []); copyRows('subjects', 'Subject line', []); previewRows([]);
  $('html').value = ''; $('plain').value = ''; $('notes').innerHTML = ''; $('btnCard').classList.add('hidden');
  $('size').textContent = ''; $('frame').srcdoc = ''; $('imgCard').classList.add('hidden');
}

function list(items) { return '<ul class="list">' + items.map(i => '<li>' + i.replace(/</g, '&lt;') + '</li>').join('') + '</ul>'; }

function show(r) {
  $('meta').textContent = r.sendTime ? 'Send: ' + r.sendTime : '';
  copyRows('senders', 'Sender name', r.senders);
  copyRows('subjects', 'Subject line', r.subjects);
  previewRows(r.previews);
  $('html').value = r.html;
  $('plain').value = r.plainText || '';
  $('size').textContent = Math.round(r.bytes / 1024 * 10) / 10 + ' KB';
  let notes = '';
  if (r.footer) {
    const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    if (r.footer.state === 'locked') notes += '<div class="note warn"><b>Footer box links still directing to ' + esc(r.footer.regular) + '</b>They are part of the NGP theme, so this email’s page is not used there.</div>';
    else notes += r.footer.state === 'override'
      ? '<div class="note warn"><b>Footer box links are directing to ' + esc(r.footer.event) + '</b><button type="button" class="ghost small" id="footerBack">Send them back to ' + esc(r.footer.regular) + '</button></div>'
      : '<div class="note warn"><b>Footer box links still directing to ' + esc(r.footer.regular) + '</b><button type="button" class="ghost small" id="footerOv">Send them to ' + esc(r.footer.event) + ' instead</button></div>';
  }
  const al = r.amountLinks || [];
  if (r.warnings.length || al.length) {
    let items = r.warnings.map(w => '<li>' + esc(w) + '</li>').join('');
    items += al.map(x => '<li>' + (x.on ? 'Set amount=' + esc(x.amount) + ' on the link "' + esc(x.text) + '"' : 'Not setting an amount on the link "' + esc(x.text) + '"')
      + ' <button type="button" class="ghost small" data-amt="' + x.index + '">' + (x.on ? 'Remove the amount' : 'Set amount=' + esc(x.amount)) + '</button></li>').join('');
    notes += '<div class="note warn"><b>Check these</b><ul class="list">' + items + '</ul></div>';
  }
  if (r.changes.length) notes += '<div class="note ok"><b>What was done</b>' + list(r.changes) + '</div>';
  $('notes').innerHTML = notes;
  $('notes').querySelectorAll('[data-amt]').forEach(btn => btn.addEventListener('click', () => {
    const idx = parseInt(btn.dataset.amt, 10), pos = linkAmountOff.indexOf(idx);
    if (pos >= 0) linkAmountOff.splice(pos, 1); else linkAmountOff.push(idx);
    run();
  }));
  const ov = $('footerOv'), back = $('footerBack');
  if (ov) ov.addEventListener('click', () => {
    if (!confirm('Are you sure? Buttons in the footer have a direct dollar amount and overriding might be confusing.')) return;
    if (!confirm('Last check: send the footer box buttons to ' + r.footer.event + '?')) return;
    footerOverride = true; run();
  });
  if (back) back.addEventListener('click', () => { footerOverride = false; run(); });
  renderImages(r);
  renderButtons(r);
  const doc = EmailEngine.previewDoc(current, r, previewMode);
  $('frame').srcdoc = doc;
}

function renderImages(r) {
  const card = $('imgCard'), box = $('imgs');
  if (!r.images.length) { card.classList.add('hidden'); box.innerHTML = ''; return; }
  card.classList.remove('hidden');
  if (box.children.length === r.images.length) {
    // keep untouched fields in step with the page box and the draft
    box.querySelectorAll('.imgrow').forEach((row, i) => {
      const im = r.images[i]; if (!im) return;
      const link = row.querySelector('[data-f=link]');
      if (imageLinks[i] == null && document.activeElement !== link) link.value = im.docLink || '';
      row.querySelectorAll('[data-a]').forEach(n => n.classList.toggle('on', n.dataset.a === im.align));
      row.querySelectorAll('[data-w]').forEach(n => { n.max = im.maxWidth; if (document.activeElement !== n) n.value = im.width; });
    });
    return;
  }
  box.innerHTML = '';
  r.images.forEach((im, i) => {
    const row = document.createElement('div');
    row.className = 'imgrow';
    const thumb = im.src ? '<img src="' + im.src.replace(/"/g, '&quot;') + '" alt="" />' : '<div class="ph">Image ' + (i + 1) + '</div>';
    const val = x => String(x == null ? '' : x).replace(/"/g, '&quot;');
    row.innerHTML = thumb + '<div class="imgfields">'
      + '<input type="text" data-f="url" placeholder="Hosted image URL" value="' + val(imageUrls[i] || im.url) + '" />'
      + '<div class="libslot"></div>'
      + '<input type="text" data-f="alt" placeholder="Alt text" value="' + val(imageAlts[i] != null ? imageAlts[i] : im.docAlt) + '" />'
      + '<div class="linkrow"><input type="text" data-f="link" placeholder="Image links to (optional)" value="' + val(imageLinks[i] != null ? imageLinks[i] : im.docLink) + '" />'
      + '<button type="button" class="ghost small">Match Above Link</button></div>'
      + (im.align ? '<div class="widthrow"><span>Align</span><div class="seg">'
        + ['left', 'center', 'right'].map(a => '<button type="button" data-a="' + a + '"' + (a === im.align ? ' class="on"' : '') + '>' + a[0].toUpperCase() + a.slice(1) + '</button>').join('')
        + '</div></div>' : '')
      + (im.align ? '<div class="checks"><label><input type="checkbox" data-box' + (im.boxed ? ' checked' : '') + ' /> Box around image</label></div>' : '')
      + '<div class="widthrow"><span>Width</span>'
      + '<input type="range" data-w="slide" aria-label="Image width" min="40" step="1" max="' + im.maxWidth + '" value="' + im.width + '" />'
      + '<input type="number" data-w="box" aria-label="Image width in pixels" min="40" max="' + im.maxWidth + '" value="' + im.width + '" /><span>px</span></div>'
      + '</div>';
    const f = n => row.querySelector('[data-f=' + n + ']');
    f('url').addEventListener('input', e => { imageUrls[i] = e.target.value.trim(); schedule(); });
    f('alt').addEventListener('input', e => { imageAlts[i] = e.target.value; schedule(); });
    f('link').addEventListener('input', e => { imageLinks[i] = e.target.value.trim(); schedule(); });
    row.querySelectorAll('[data-a]').forEach(btn => btn.addEventListener('click', () => {
      imageAligns[i] = btn.dataset.a;
      row.querySelectorAll('[data-a]').forEach(n => n.classList.toggle('on', n === btn));
      schedule();
    }));
    const boxCk = row.querySelector('[data-box]');
    if (boxCk) boxCk.addEventListener('change', () => { imageBoxes[i] = boxCk.checked; schedule(); });
    const slide = row.querySelector('[data-w=slide]'), box2 = row.querySelector('[data-w=box]');
    slide.addEventListener('input', () => { imageWidths[i] = +slide.value; box2.value = slide.value; schedule(); });
    // wait for a whole number before applying what is typed
    box2.addEventListener('input', () => { const v = +box2.value; if (v >= 40) { imageWidths[i] = v; slide.value = v; schedule(); } });
    box2.addEventListener('change', () => { const v = Math.min(+slide.max, Math.max(40, +box2.value || +slide.value)); imageWidths[i] = v; box2.value = slide.value = v; schedule(); });
    row.querySelector('button').addEventListener('click', () => { const p = $('page').value.trim() || current.defaultPage; f('link').value = p; imageLinks[i] = p; schedule(); });
    // saved images: a link typed here is remembered for this client
    const remember = async () => {
      const err = await ImageLibrary.save(current.id, f('url').value.trim(), f('alt').value.trim());
      if (err) alert('Could not save the image link: ' + err);
    };
    f('url').addEventListener('change', async () => { await remember(); renderLibrary(); });
    f('alt').addEventListener('change', remember);
    box.appendChild(row);
  });
  renderLibrary();
}

function renderLibrary() {
  document.querySelectorAll('#imgs .imgrow').forEach((row, i) => {
    const url = row.querySelector('[data-f=url]'), alt = row.querySelector('[data-f=alt]');
    ImageLibrary.render(row.querySelector('.libslot'), {
      client: current.id, url: url.value.trim(), alt: () => alt.value.trim(),
      pick: item => {
        url.value = imageUrls[i] = item.url;
        if (item.alt) alt.value = imageAlts[i] = item.alt;
        schedule(); renderLibrary();
      }
    });
  });
}

/* ---------- one small settings panel per button and per express stack ---------- */
function btnVal(i, k, b) {
  const o = buttonOv[i];
  return o && o[k] != null ? o[k] : b.defaults[k];
}
function esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
function allowedCounts(cols) { return String(cols) === '2' ? [3, 5] : [3, 4, 5]; }

function buildButtonRow(b, i, n) {
  const row = document.createElement('div');
  row.className = 'btnrow';
  row.dataset.i = i;
  const set = (k, v) => { (buttonOv[i] = buttonOv[i] || {})[k] = v; schedule(); };
  const checks = '<label class="inl"><input type="checkbox" data-k="recurring" /> Recurring</label><label class="inl"><input type="checkbox" data-k="caps" /> All caps</label>';
  if (b.type === 'button') {
    const sub = /substack/i.test(b.title || '');
    row.innerHTML = '<div class="btitle">Button ' + n + ' <span>' + esc(b.title) + '</span>' + (sub ? '' : '<button type="button" class="ghost small" data-act="kind">Switch to express stack</button>') + '</div>'
      + '<div class="bfields">'
      + '<input type="text" data-k="label" placeholder="Button text" />'
      + '<div class="linkrow"><input type="text" data-k="link" placeholder="Button links to" /><button type="button" class="ghost small" data-act="page">Match Above Link</button></div>'
      + '<input type="text" data-k="amount" placeholder="Amount (none)" />'
      + '<div class="bchecks">' + checks + '<label class="inl"><input type="checkbox" data-k="fit" /> Fit to text</label></div></div>';
  } else {
    row.innerHTML = '<div class="btitle">Express stack ' + n + '<button type="button" class="ghost small" data-act="kind">Switch to single button</button></div>'
      + '<div class="bfields"><div class="row3">'
      + '<div><label>Layout</label><select data-k="columns"><option value="1">One column</option><option value="2">Two columns</option></select></div>'
      + '<div><label>Amount buttons</label><select data-k="count"></select></div>'
      + '<div><label>Highlight</label><select data-k="highlight"></select></div></div>'
      + '<div class="bchecks">' + checks + '<label class="inl" data-fitwrap><input type="checkbox" data-k="fit" /> Fit to text</label></div></div>';
  }
  const field = k => row.querySelector('[data-k=' + k + ']');
  row.querySelectorAll('input[type=text]').forEach(inp => inp.addEventListener('input', () => set(inp.dataset.k, inp.value)));
  row.querySelectorAll('input[type=checkbox]').forEach(cb => cb.addEventListener('change', () => set(cb.dataset.k, cb.checked)));
  const kindBtn = row.querySelector('[data-act=kind]');
  if (kindBtn) kindBtn.addEventListener('click', () => set('kind', b.type === 'stack' ? 'button' : 'stack'));
  const pageBtn = row.querySelector('[data-act=page]');
  if (pageBtn) pageBtn.addEventListener('click', () => {
    const p = $('page').value.trim() || current.defaultPage;
    field('link').value = p; set('link', p);
  });
  if (b.type === 'stack') {
    const refill = () => {
      const cols = field('columns').value;
      const ok = allowedCounts(cols);
      let cur = parseInt(field('count').value || btnVal(i, 'count', b), 10);
      if (!ok.includes(cur)) cur = ok.includes(cur - 1) ? cur - 1 : ok[ok.length - 1];
      field('count').innerHTML = ok.map(x => '<option value="' + x + '">' + x + ' amounts</option>').join('');
      field('count').value = String(cur);
      const hiKeep = parseInt(field('highlight').value || btnVal(i, 'highlight', b) || 0, 10);
      field('highlight').innerHTML = '<option value="0">None</option>' + Array.from({ length: cur }, (_, x) => '<option value="' + (x + 1) + '">Button ' + (x + 1) + '</option>').join('');
      field('highlight').value = String(hiKeep >= 1 && hiKeep <= cur ? hiKeep : 0);
    };
    field('columns').value = String(btnVal(i, 'columns', b));
    const fitWrap = row.querySelector('[data-fitwrap]');
    const syncFit = () => { fitWrap.style.display = field('columns').value === '2' ? 'none' : ''; };
    syncFit();
    field('count').innerHTML = '<option value="' + btnVal(i, 'count', b) + '"></option>';
    field('count').value = String(btnVal(i, 'count', b));
    refill();
    field('columns').addEventListener('change', () => { set('columns', field('columns').value); syncFit(); refill(); set('count', field('count').value); set('highlight', field('highlight').value); });
    field('count').addEventListener('change', () => { set('count', field('count').value); refill(); set('highlight', field('highlight').value); });
    field('highlight').addEventListener('change', () => set('highlight', field('highlight').value));
  }
  return row;
}

function refreshButtonRow(row, b, i) {
  row.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k;
    const touched = buttonOv[i] && buttonOv[i][k] != null;
    if (touched || document.activeElement === el) return;
    const v = b.defaults[k];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); }
    else el.value = v == null ? '' : v;
  });
}

function renderButtons(r) {
  const card = $('btnCard'), box = $('btns');
  if (!r.buttons || !r.buttons.length) { card.classList.add('hidden'); box.innerHTML = ''; box.dataset.sig = ''; return; }
  card.classList.remove('hidden');
  $('btnTitle').textContent = 'Buttons (' + r.buttons.length + ')';
  const sig = r.buttons.map(b => b.type).join(',');
  if (box.dataset.sig === sig && box.children.length === r.buttons.length) {
    Array.from(box.children).forEach((row, i) => refreshButtonRow(row, r.buttons[i], i));
    return;
  }
  box.dataset.sig = sig;
  box.innerHTML = '';
  const seen = { button: 0, stack: 0 };
  r.buttons.forEach((b, i) => {
    seen[b.type]++;
    const row = buildButtonRow(b, i, seen[b.type]);
    box.appendChild(row);
    refreshButtonRow(row, b, i);
  });
}

async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  const old = btn.textContent; btn.textContent = 'Copied';
  setTimeout(() => { btn.textContent = old; }, 1200);
}

const platLabel = p => (p === 'sb' ? 'Switchboard' : p === 'ngp' ? 'NGP' : p === 'mailchimp' ? 'Mailchimp' : p);
function barColorOf(c) {
  const hex = (c.style && c.style.bar) || '#1C3764';
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#1B2733' : '#FFFFFF';
}
function setBanner(c) {
  const bar = $('clientBar');
  bar.classList.remove('hidden');
  bar.style.background = (c.style && c.style.bar) || '#1C3764';
  bar.style.color = barColorOf(c);
  $('cbName').textContent = c.name;
  const p = platOf(c);
  $('cbPlat').textContent = p === 'sb' ? 'SB' : p === 'mailchimp' ? 'MC' : platLabel(p);
}
let roster = null, rosterDone = false, pickTab = '', hideInactive = true;
let clientStatus = { approved: [] };   // clients/status.json, drives the picker badges
const STATUS_MARK = { approved: ['\u2713', 'Approved'], review: ['!', 'Needs review'], missing: ['\u2715', 'No template yet'] };
function pickClient(id) {
  const sel = $('client');
  sel.value = id; sel.dispatchEvent(new Event('change'));
  rememberClient(id);
  $('picker').classList.add('hidden');
}
function recentClients() {
  try { return JSON.parse(localStorage.getItem('eb_recent') || '[]').filter(id => clients[id]); } catch (e) { return []; }
}
function rememberClient(id) {
  try { localStorage.setItem('eb_recent', JSON.stringify([id].concat(recentClients().filter(x => x !== id)).slice(0, 6))); } catch (e) { /* ignore */ }
}
const clientKey = n => (window.EBRoster ? EBRoster.norm(n) : String(n || '').toLowerCase());
/* clients with no template yet: everyone on tuesday's board who has none */
function missingClients(ids) {
  const have = new Set(ids.map(id => clientKey(clients[id].name))), out = {};
  ((roster && roster.clients) || []).forEach(c => { const k = clientKey(c.name); if (!have.has(k)) { have.add(k); out['missing-' + k] = c; } });
  return out;
}
/* which CRM a client is on comes from tuesday; a template's own setting only stands in where tuesday has none */
function platOf(c) {
  const known = roster && roster.clients.find(r => clientKey(r.name) === clientKey(c.name));
  return (known && known.platform) || c.platform;
}
/* a client is active while it is on tuesday's board */
const isActive = c => !roster || roster.active.has(clientKey(c.name));
function inTab(c, tab) {
  if (tab === 'mine') return roster.mine.has(clientKey(c.name));
  if (tab === 'approvals') return roster.approvals.has(clientKey(c.name));
  return isActive(c);
}
/* My Clients | My Approvals | All, once the roster is in; the "my" tabs only show for someone who has some.
 * "Inactive" means no approved template yet (red x or yellow triangle). The tabs leave those out; above them, tuesday's
 * admins get the switch that brings them in. */
function renderTabs(ids) {
  const bar = $('pickTabs');
  bar.innerHTML = '';
  $('pickHide').classList.toggle('hidden', !(roster && roster.admin));
  $('pickHideBox').checked = hideInactive;
  $('pickHideBox').onchange = () => { hideInactive = $('pickHideBox').checked; renderPicker(ids); };
  if (!roster) return;
  const every = ids.map(id => clients[id]).concat(Object.values(missingClients(ids)));
  const tabs = [['mine', 'My Clients'], ['approvals', 'My Approvals'], ['all', 'All']]
    .filter(([t]) => t === 'all' || every.some(c => inTab(c, t)));
  // the tab used last time; My Clients the first time
  let want = pickTab;
  try { want = want || localStorage.getItem('eb_pick_tab'); } catch (e) { /* ignore */ }
  pickTab = tabs.some(([t]) => t === want) ? want : tabs[0][0];
  tabs.forEach(([t, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.tab = t; b.classList.toggle('on', t === pickTab);
    b.addEventListener('click', () => {
      pickTab = t;
      try { localStorage.setItem('eb_pick_tab', t); } catch (e) { /* ignore */ }
      bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      renderPicker(ids);
    });
    bar.appendChild(b);
  });
}
function renderPicker(ids) {
  const list = $('pickerList');
  if (!rosterDone) { list.innerHTML = ''; return; }   // a moment, so the list is not drawn twice
  const q = $('pickSearch').value.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const missing = missingClients(ids);
  const info = id => clients[id] || missing[id];
  const statusOf = id => missing[id] ? 'missing' : (clientStatus.approved || []).includes(id) ? 'approved' : 'review';
  const hit = id => {
    const c = info(id);
    // each typed word must start a word of the name, id or platform ("mo house" finds Missouri House, not Democrats)
    const hay = (c.name + ' ' + id + ' ' + platLabel(platOf(c))).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    return words.every(w => hay.some(x => x.startsWith(w)));
  };
  const order = (x, y) => info(x).name.localeCompare(info(y).name);
  const showInactive = !!roster && roster.admin && !hideInactive;
  const everyone = ids.concat(Object.keys(missing)).filter(id => isActive(info(id)));   // off tuesday's board = gone
  // the switch tidies the tabs only: a search, and the Recent row, still find every client. Without the roster there are no tabs.
  const shown = q || !roster ? everyone : everyone.filter(id => inTab(info(id), pickTab) && (showInactive || statusOf(id) === 'approved'));
  const all = shown.filter(hit).sort(order);
  const recent = q ? [] : recentClients().filter(id => everyone.includes(id)).slice(0, 3);   // newest first
  const card = id => {
    const c = info(id), status = statusOf(id), mark = STATUS_MARK[status];
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pick ' + status; b.dataset.id = id;
    if (status !== 'missing') b.style.borderLeftColor = (c.style && (c.style.hiBg || c.style.btnBg || c.style.bar)) || '#1C3764';
    b.innerHTML = '<span></span><small></small><i class="mark"></i>';
    b.firstChild.textContent = c.name; b.title = c.name + ': ' + mark[1];
    const p = platOf(c);
    b.children[1].textContent = p ? platLabel(p) : '';
    // an approved client needs no badge: only the ones that need review or have no template are marked
    if (status === 'approved') b.lastChild.remove();
    else { b.lastChild.textContent = mark[0]; b.lastChild.setAttribute('aria-label', mark[1]); }
    // a client with no template yet opens the template page, to make the first one
    if (status === 'missing') b.addEventListener('click', () => { location.href = 'templates.html?name=' + encodeURIComponent(c.name); });
    else b.addEventListener('click', () => pickClient(id));
    return b;
  };
  const section = (arr, label, cls) => {
    if (label) { const h = document.createElement('div'); h.className = 'picksec'; h.textContent = label; list.appendChild(h); }
    if (!arr.length) { const n = document.createElement('div'); n.className = 'picknone'; n.textContent = q ? 'No client matches "' + $('pickSearch').value.trim() + '"' : 'None'; list.appendChild(n); return; }
    const g = document.createElement('div'); g.className = 'pickgrid' + (cls ? ' ' + cls : '');
    arr.forEach(id => g.appendChild(card(id)));
    list.appendChild(g);
  };
  list.innerHTML = '';
  if (recent.length) section(recent, 'Recent', 'recent');
  section(all);
  fitPickNames();
}
// a client name always stays on one line: long names shrink to fit the card
function fitPickNames() {
  document.querySelectorAll('#pickerList .pick > span').forEach(n => {
    n.style.fontSize = '';
    let size = 14;
    while (n.scrollWidth > n.clientWidth && size > 8) { size -= 0.5; n.style.fontSize = size + 'px'; }
  });
}
window.addEventListener('resize', fitPickNames);
function openPicker(ids) {
  renderTabs(ids);
  $('pickSearch').value = '';
  $('pickSearch').oninput = () => renderPicker(ids);
  $('pickSearch').onkeydown = ev => {
    const first = $('pickerList').querySelector('.pick:not(:disabled)');
    if (ev.key === 'Enter' && first) { ev.preventDefault(); first.click(); }
    if (ev.key === 'ArrowDown' && first) { ev.preventDefault(); first.focus(); }
  };
  $('pickerList').onkeydown = ev => {
    const cards = [...$('pickerList').querySelectorAll('.pick')];
    const i = cards.indexOf(document.activeElement);
    if (i < 0) return;
    const cols = Math.max(1, Math.round($('pickerList').querySelector('.pickgrid').clientWidth / cards[0].offsetWidth));
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[ev.key];
    if (move === undefined) return;
    ev.preventDefault();
    let j = i + move;
    while (cards[j] && cards[j].disabled) j += move;
    if (j < 0) $('pickSearch').focus(); else if (cards[j]) cards[j].focus();
  };
  $('picker').onclick = ev => { if (ev.target === $('picker') && current) $('picker').classList.add('hidden'); };
  $('picker').onkeydown = ev => { if (ev.key === 'Escape' && current) $('picker').classList.add('hidden'); };
  renderPicker(ids);
  $('picker').classList.remove('hidden');
  fitPickNames();
  $('pickSearch').focus();
}

async function init() {
  const ids = await (await fetch('clients/index.json', { cache: 'no-store' })).json();
  await Promise.all(ids.map(id => loadClient(id)));
  try { clientStatus = await (await fetch('clients/status.json', { cache: 'no-store' })).json(); } catch (e) { /* no badges file */ }
  const sel = $('client');
  ids.forEach(id => { const o = document.createElement('option'); o.value = id; o.textContent = clients[id].name; sel.appendChild(o); });
  sel.value = '';
  current = null;
  if (ids.some(i => clients[i]._local)) {
    $('localNote').classList.remove('hidden');
    $('localReset').addEventListener('click', () => {
      ids.forEach(i => { try { localStorage.removeItem('eb_cfg_' + i); } catch (e) { /* ignore */ } });
      location.reload();
    });
  }
  sel.addEventListener('change', () => {
    current = clients[sel.value];
    try { localStorage.setItem('eb_client', sel.value); } catch (e) { /* ignore */ }
    pageDirty = false; pageTyped = false; footerOverride = false; resetImages(); $('imgs').innerHTML = '';
    renderClientControls(); setBanner(current); schedule();
  });
  $('cbChange').addEventListener('click', () => openPicker(ids));
  const wanted = new URLSearchParams(location.search).get('client');
  if (wanted && clients[wanted]) { pickClient(wanted); }
  else openPicker(ids);
  $('page').addEventListener('input', () => {
    pageTyped = true; pageAuto = false; footerOverride = false; pageDirty = !!current && $('page').value.trim() !== current.defaultPage; schedule(); });
  ['refcode', 'fix', 'recurring'].forEach(id => $(id).addEventListener('input', schedule));
  $('fix').addEventListener('change', schedule);
  // the template menu closes on a click anywhere else, or Escape
  document.addEventListener('click', e => { if (!$('tplMenu').contains(e.target)) $('tplMenu').open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('tplMenu').open = false; });
  $('recurring').addEventListener('change', schedule);
  $('draft').addEventListener('input', () => { $('imgs').innerHTML = ''; schedule(); });
  $('draft').addEventListener('paste', () => { pageTyped = false; resetImages(); $('imgs').innerHTML = ''; setTimeout(schedule, 50); });
  document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => copy($(b.dataset.copy).value, b)));
  document.querySelectorAll('#seg button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#seg button').forEach(x => x.classList.toggle('on', x === b));
    $('frameWrap').className = b.dataset.w;
  }));
  document.querySelectorAll('#modeSeg button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#modeSeg button').forEach(x => x.classList.toggle('on', x === b));
    previewMode = b.dataset.m;
    if (last) $('frame').srcdoc = EmailEngine.previewDoc(current, last, previewMode);
  }));
  ImageLibrary.onChange(renderLibrary);
  // saved templates can only be read once someone is signed in
  EBAuth.gate().then(() => TemplateStore.list()).then(rows => {
    if (!rows.length) return;
    addSaved(rows, ids);
    if (current) { current = withTemplate(current.id, current.templateId || ''); renderClientControls(); setBanner(current); schedule(); }
    else if (wanted && clients[wanted]) pickClient(wanted);
    if (!$('picker').classList.contains('hidden')) { renderTabs(ids); renderPicker(ids); }
  });
  const settle = found => {
    if (found) roster = found;
    rosterDone = true;
    if (current) { setBanner(current); schedule(); }
    if (!$('picker').classList.contains('hidden')) { renderTabs(ids); renderPicker(ids); }
  };
  EBAuth.gate().then(() => {
    setTimeout(() => { if (!rosterDone) settle(null); }, 4000);   // show the built clients if tuesday is slow to answer
    return window.EBRoster && EBRoster.load();
  }).then(settle);
  window.__eb = { run, get last() { return last; }, clients };
}
init();
})();
