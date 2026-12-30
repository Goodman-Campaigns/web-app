/* The Change Log button in the header opens a panel at the side listing the five most recent dates in CHANGELOG.md,
 * newest first (the same idea as tuesday's). It reads the file each time, so it is current as soon as a push is live.
 * It understands what that file uses: "## YYYY-MM-DD" headings, "- " bullets with indented continuation lines, **bold**. */
(() => {
  const DAYS = 5;
  const button = document.getElementById('clogBtn');
  if (!button) return;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function parse(md) {
    const days = [];
    let day = null, item = false;
    md.replace(/\r\n/g, '\n').split('\n').forEach(line => {
      const head = /^##\s+(\d{4}-\d{2}-\d{2})\b/.exec(line);
      if (head) { day = days.find(d => d.date === head[1]); if (!day) days.push(day = { date: head[1], items: [] }); item = false; return; }
      const bullet = /^[-*]\s+(.*)$/.exec(line);
      if (day && bullet) { day.items.push(bullet[1]); item = true; return; }
      if (item && /^\s+\S/.test(line)) day.items[day.items.length - 1] += ' ' + line.trim();
      else item = false;
    });
    return days.filter(d => d.items.length).sort((a, b) => b.date.localeCompare(a.date)).slice(0, DAYS);
  }

  function html(days) {
    return days.map(d => {
      const [y, m, day] = d.date.split('-').map(Number);
      const label = new Date(y, m - 1, day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      return `<h3>${label}</h3><ul>${d.items.map(t => `<li>${esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')}</li>`).join('')}</ul>`;
    }).join('');
  }

  const panel = document.createElement('dialog');
  panel.id = 'clog';
  panel.innerHTML = '<div class="clog-in"><div class="clog-top"><h2>Change Log</h2><button type="button">Close</button></div><div></div></div>';
  document.body.appendChild(panel);
  const list = panel.querySelector('.clog-in').lastElementChild;
  panel.querySelector('button').addEventListener('click', () => panel.close());
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });   // a click outside the panel

  button.addEventListener('click', async () => {
    panel.showModal();
    try {
      const r = await fetch('CHANGELOG.md?v=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      list.innerHTML = html(parse(await r.text()));
    } catch (e) {
      list.innerHTML = '<p>Couldn’t load the change log.</p>';
    }
  });
})();
