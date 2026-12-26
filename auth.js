/* Sign-in: the screen shown before the builder opens, and the one Supabase connection the app shares.
 * It keeps casual visitors out and lets staff save pictures and templates. It does not hide the files in this
 * repository, which is public; what is saved in Supabase is protected by the database rules (supabase/*.sql).
 * If the sign-in library cannot be loaded at all, the builder opens anyway, so an outage does not stop work. */
window.EBAuth = (function () {
'use strict';
const SB_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.0/dist/umd/supabase.min.js';
// both are public values: they only identify the project, the database rules protect the data
const SB_URL = 'https://actcnjaalhiweabhtsgh.supabase.co';
const SB_KEY = 'sb_publishable_h70e3jQdiL5zTRtz8DX11Q_FokQj6ir';

let sb = null, user = null, starting = null;
const listeners = [];
const allowed = u => !!u && /@goodmancampaigns\.com$/i.test(u.email || '') && (u.app_metadata || {}).provider === 'google';

function loadLib() {
  if (window.supabase && window.supabase.createClient) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SB_LIB; s.onload = resolve; s.onerror = () => reject(new Error('Could not load the sign-in library'));
    document.head.appendChild(s);
  });
}

function set(session) {
  const next = (session && session.user) || null;
  if ((next && next.id) === (user && user.id)) return;
  user = next;
  listeners.forEach(f => f(user));
}

function start() {
  if (!starting) starting = loadLib().then(async () => {
    sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    const got = await sb.auth.getSession();
    user = (got.data.session && got.data.session.user) || null;
    // fires when the sign-in window finishes; deferred because supabase-js must not be called from inside the callback
    sb.auth.onAuthStateChange((evt, session) => setTimeout(() => set(session), 0));
    window.addEventListener('storage', async e => {
      if (e.key && e.key.indexOf('sb-') === 0) { const s = await sb.auth.getSession(); set(s.data.session); }
    });
  }).catch(e => { starting = null; throw e; });
  return starting;
}

let ready = null;
/* covers the page until a goodmancampaigns.com account is signed in; resolves once the page may be used */
function gate() {
  if (ready) return ready;
  const cover = document.createElement('div');
  cover.id = 'signinGate';
  cover.style.cssText = 'position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;background:var(--bg,#fff);color:var(--ink,#14213D);';
  cover.innerHTML = '<img src="favicon.svg" alt="" width="56" height="56" /><div style="font-size:22px;font-weight:700">Email Builder</div>' +
    '<button type="button" hidden>Sign in with Google</button><div role="status" style="font-size:14px"></div>';
  document.body.appendChild(cover);
  const button = cover.querySelector('button'), msg = cover.querySelector('[role=status]');
  ready = new Promise(resolve => {
    const open = () => { cover.remove(); resolve(); };
    const check = () => {
      if (!cover.isConnected) return;
      if (allowed(user)) return open();
      button.hidden = false;
      msg.textContent = user ? 'Use your goodmancampaigns.com account.' : '';
    };
    button.addEventListener('click', async () => {
      const w = window.open('', 'eb-signin', 'width=500,height=650');   // opened before any waiting, or it gets blocked
      if (!w) { msg.textContent = 'Allow pop-ups for this site and try again.'; return; }
      if (user && !allowed(user)) await sb.auth.signOut({ scope: 'local' });
      w.location = 'signin.html';
    });
    start().then(() => { listeners.push(check); check(); })
      .catch(e => { console.warn('Sign-in unavailable:', e.message || e); open(); });
  });
  return ready;
}

return {
  gate, start,
  client: () => sb,
  user: () => user,
  signedIn: () => allowed(user),
  onChange: f => listeners.push(f)
};
})();
