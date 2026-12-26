/* Shared image library: saved picture links per client, so nobody has to dig them out of NGP or Switchboard again.
 * Only links are stored; thumbnails load from wherever the picture is already hosted.
 * Storage: table email_images in the tuesday Supabase project (set up by supabase/images.sql).
 * Anyone can see saved pictures; saving and removing needs a goodmancampaigns.com Google sign-in (signin.html).
 * If the table or the network is unavailable the library simply does not appear and the builder works as before. */
window.ImageLibrary = (function () {
'use strict';
const SB_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.0/dist/umd/supabase.min.js';
// both are public values: they only identify the project, the database rules protect the data
const SB_URL = 'https://actcnjaalhiweabhtsgh.supabase.co';
const SB_KEY = 'sb_publishable_h70e3jQdiL5zTRtz8DX11Q_FokQj6ir';

let sb = null, user = null, starting = null, pending = null;
const cache = {};      // client id -> [{id, url, alt}], newest first
const loading = {};
let changed = () => {};

function loadLib() {
  if (window.supabase && window.supabase.createClient) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SB_LIB; s.onload = resolve; s.onerror = () => reject(new Error('Could not load the sign-in library'));
    document.head.appendChild(s);
  });
}

function start() {
  // inside the builder the sign-in screen (auth.js) has already made the connection, so share it
  if (!starting && window.EBAuth) starting = EBAuth.start().then(() => {
    sb = EBAuth.client(); user = EBAuth.user();
    EBAuth.onChange(u => refreshUser(u && { user: u }));
  });
  if (!starting) starting = loadLib().then(async () => {
    sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    const got = await sb.auth.getSession();
    user = (got.data.session && got.data.session.user) || null;
    // fires when the sign-in window finishes; deferred because supabase-js must not be called from inside the callback
    sb.auth.onAuthStateChange((evt, session) => setTimeout(() => refreshUser(session), 0));
    window.addEventListener('storage', async e => {
      if (e.key && e.key.indexOf('sb-') === 0) { const s = await sb.auth.getSession(); refreshUser(s.data.session); }
    });
  });
  return starting;
}

async function refreshUser(session) {
  const next = (session && session.user) || null;
  if ((next && next.id) === (user && user.id)) return;
  user = next;
  if (user && pending) { const p = pending; pending = null; await save(p.client, p.url, p.alt); }
  changed();
}

// a real hosted picture, not the temporary copy that comes along with a Google Doc paste
const savable = url => /^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(url || '') && !/googleusercontent\.com/i.test(url);

function load(client) {
  if (!loading[client]) loading[client] = start().then(async () => {
    const res = await sb.from('email_images').select('id,url,alt').eq('client_id', client).order('created_at', { ascending: false });
    if (res.error) throw res.error;
    cache[client] = res.data;
  }).catch(e => { console.warn('Image library unavailable:', e.message || e); delete loading[client]; throw e; });
  return loading[client];
}

async function reload(client) { delete loading[client]; await load(client); }

// returns '' when saved, otherwise what went wrong
async function save(client, url, alt) {
  if (!user || !savable(url) || !cache[client]) return '';
  alt = String(alt || '').slice(0, 500);
  const had = cache[client].find(x => x.url === url);
  let res;
  if (had) {
    // never overwrite alt text someone already saved with this picture
    if (had.alt || !alt) return '';
    res = await sb.from('email_images').update({ alt }).eq('id', had.id);
  } else {
    res = await sb.from('email_images').insert({ client_id: client, url, alt });
    if (res.error && res.error.code === '23505') res = { error: null };   // someone else saved it first
  }
  if (res.error) return res.error.message;
  await reload(client);
  changed();
  return '';
}

async function remove(client, id) {
  const res = await sb.from('email_images').delete().eq('id', id);
  if (res.error) return res.error.message;
  await reload(client);
  changed();
  return '';
}

function signIn() {
  const w = window.open('signin.html', 'eb-signin', 'width=500,height=650');
  if (!w) alert('The sign-in window was blocked. Allow pop-ups for this site and try again.');
}

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const btn = (cls, text) => { const b = el('button', cls, text); b.type = 'button'; return b; };

// draws one picture's "Saved images" strip into `slot`. opts: client, url, alt() , pick(item)
async function render(slot, opts) {
  try { await load(opts.client); } catch (e) { slot.innerHTML = ''; return; }
  const list = cache[opts.client] || [];
  const box = el('div', 'lib');
  const head = el('div', 'libhead');
  head.appendChild(el('span', '', list.length ? 'Saved images' : 'No saved images yet'));
  if (!user) {
    const b = btn('ghost small', 'Sign in to save images');
    b.addEventListener('click', () => { pending = { client: opts.client, url: opts.url, alt: opts.alt() }; signIn(); });
    head.appendChild(b);
  }
  box.appendChild(head);
  if (list.length) {
    const grid = el('div', 'libgrid');
    list.forEach(item => {
      const cell = el('div', 'libitem' + (item.url === opts.url ? ' on' : ''));
      const pick = btn('libpick');
      pick.title = item.alt || item.url.split('/').pop();
      const img = el('img'); img.loading = 'lazy'; img.src = item.url; img.alt = item.alt || item.url.split('/').pop();
      pick.appendChild(img);
      pick.addEventListener('click', () => opts.pick(item));
      cell.appendChild(pick);
      if (user) {
        const x = btn('libx', '\u00d7');
        x.setAttribute('aria-label', 'Remove saved image');
        x.addEventListener('click', async () => {
          if (!confirm('Remove this saved image for everyone?')) return;
          const err = await remove(opts.client, item.id);
          if (err) alert('Could not remove it: ' + err);
        });
        cell.appendChild(x);
      }
      grid.appendChild(cell);
    });
    box.appendChild(grid);
  }
  slot.innerHTML = '';
  slot.appendChild(box);
}

// runs inside signin.html (the small window), so the draft in the builder is never reloaded
async function signInPage(msg) {
  try {
    const failed = new URLSearchParams(location.search + '&' + location.hash.slice(1)).get('error_description');
    if (failed) { msg.textContent = 'Sign-in failed: ' + failed; return; }
    await start();
    if (user) { msg.textContent = 'Signed in. You can close this window.'; window.close(); return; }
    const res = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { hd: 'goodmancampaigns.com', prompt: 'select_account' } } });
    if (res.error) msg.textContent = 'Sign-in failed: ' + res.error.message;
  } catch (e) { msg.textContent = 'Sign-in failed: ' + (e.message || e); }
}

return { render, save, savable, signInPage, onChange: fn => { changed = fn; } };
})();
