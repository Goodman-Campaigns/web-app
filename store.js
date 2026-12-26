/* Templates staff have saved (table email_templates, set up by supabase/templates.sql).
 * Needs the signed-in connection from auth.js. If the table is not there yet, reading gives an empty list. */
window.TemplateStore = (function () {
'use strict';
const COLS = 'id,client_id,client_name,platform,name,fundraising,form,config,html,updated_at';
const missing = e => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /email_templates/.test(e.message || '') && /not (find|exist)/i.test(e.message || ''));
const NOT_SET_UP = 'Saving is not set up yet: supabase/templates.sql has not been run.';

const table = () => EBAuth.client().from('email_templates');

async function list() {
  try {
    await EBAuth.start();
    const res = await table().select(COLS).order('updated_at', { ascending: true });
    if (res.error) throw res.error;
    return res.data || [];
  } catch (e) {
    console.warn('Saved templates unavailable:', e.message || e);
    return [];
  }
}

/* adds the template, or replaces the one with the same id */
async function save(row, id) {
  const data = Object.assign({}, row, { updated_at: new Date().toISOString() });
  await EBAuth.start();
  const res = await (id ? table().update(data).eq('id', id) : table().insert(data)).select('id').single();
  if (res.error) {
    if (missing(res.error)) throw new Error(NOT_SET_UP);
    if (res.error.code === '23505') throw new Error('This client already has a template with that name.');
    throw new Error(res.error.message);
  }
  return res.data.id;
}

async function remove(id) {
  await EBAuth.start();
  const res = await table().delete().eq('id', id);
  if (res.error) throw new Error(res.error.message);
}

return { list, save, remove };
})();
