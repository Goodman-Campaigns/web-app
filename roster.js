/* Who works on which client, read from tuesday's board (it is the same database). Read only; nothing about staff or
 * clients is kept in this repo.
 * EBRoster.load() resolves to null when the board can't be read: not signed in, or the account is not on tuesday's staff. */
window.EBRoster = (function () {
  // "Amaad Rivera-Wagner (Mayor)" here and "Amaad Rivera-Wagner" there are the same client; so are "Pedro Colón" and "Pedro Colon"
  const norm = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]+/g, '');

  const PLATFORMS = { Switchboard: 'sb', NGP: 'ngp', Mailchimp: 'mailchimp' };   // tuesday's names -> the builder's

  async function load() {
    const user = window.EBAuth && EBAuth.signedIn() && EBAuth.user();
    if (!user) return null;
    try {
      const table = () => EBAuth.client().from('records');
      const staff = await table().select('id,email:data->>email,admin:data->>admin').eq('coll', 'staff');
      const list = await table().select('name:data->>name,platform:data->>emailPlatform,drafter:data->>drafterId,approver:data->>approverId,partner:data->>partnerId').eq('coll', 'clients');
      if (staff.error || list.error || !(list.data || []).length) return null;
      const email = (user.email || '').toLowerCase();
      const mySelf = (staff.data || []).filter(s => (s.email || '').toLowerCase() === email);
      const me = mySelf.map(s => s.id), admin = mySelf.some(s => String(s.admin) === 'true');   // tuesday's admins: Jacob and Neil
      const active = new Set(), mine = new Set(), approvals = new Set();
      list.data.forEach(c => {
        const n = norm(c.name);
        active.add(n);                                                    // offboarding in tuesday removes the client
        if (me.includes(c.drafter) || me.includes(c.approver) || me.includes(c.partner)) mine.add(n);
        if (me.includes(c.approver)) approvals.add(n);
      });
      const clients = list.data.map(c => ({ name: c.name, platform: PLATFORMS[c.platform] || '' }));
      return { clients, active, mine, approvals, admin };
    } catch (e) { console.warn('Client roster unavailable:', e.message || e); return null; }
  }

  return { load, norm };
})();
