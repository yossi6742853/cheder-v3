// tracking.js — חלק 5: נוכחות, מבחנים, תפקוד, רפואי (מוגבל), שיחות, אסיפות, לוח עברי.
// מחולל גנרי לרשומות-תלמיד + מודולים ייעודיים. נתונים דרך window.db או דמו מקומי.
(function () {
  'use strict';
  const DEMO = !window.sb;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  async function students() { return (window.cv3Students ? await window.cv3Students.getStudents() : []); }
  // כל הנתונים דרך המאגר המרכזי (store.js) — עם סינון הרשאות לרשומות תלמיד
  async function list(table) {
    let rows = await window.store.list(table);
    const ids = window.cv3Students ? await window.cv3Students.accessibleIds() : null;
    if (ids && rows.length && 'student_id' in rows[0]) rows = rows.filter(r => ids.includes(r.student_id));
    return rows;
  }
  async function add(table, row) { const r = await window.store.add(table, row); return { ok: r.ok, data: r.data }; }
  async function del(table, id) { return window.store.remove(table, id); }

  // ----- מחולל דף רשומות גנרי -----
  function makeRecord(cfg) {
    return async function (page) {
      const studs = await students();
      const nameOf = id => { const s = studs.find(x => x.id == id); return s ? s.name : '—'; };
      const stuOpts = studs.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('');
      const rows = await list(cfg.table);
      const fieldsHtml = cfg.fields.map(f =>
        '<input class="inp mb0' + (f.wide ? ' fld-wide' : '') + '" data-f="' + f.k + '" placeholder="' + esc(f.label) + '"' + (f.type === 'number' ? ' type="number"' : '') + '>').join('');
      page.innerHTML =
        '<div class="page-head"><button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button><h2>' + cfg.title + '</h2></div>' +
        (cfg.restricted ? '<div class="demo-note" style="margin:0 2px 12px"><i class="bi bi-shield-lock"></i> מידע רגיש — הגישה מוגבלת לתפקידים מורשים (נאכף ע"י ה-RLS בצד-שרת).</div>' : '') +
        '<div class="qr-card"><h3><i class="bi ' + cfg.icon + '"></i> רישום חדש</h3><div class="qr-grid" style="grid-template-columns:1.3fr repeat(' + cfg.fields.length + ',1fr) auto">' +
          '<select class="inp mb0" data-f="student_id"><option value="">בחר תלמיד…</option>' + stuOpts + '</select>' +
          fieldsHtml +
          '<button class="btn-primary sm" id="recSave"><i class="bi bi-plus-lg"></i> הוסף</button>' +
        '</div></div>' +
        '<div id="recList"></div>' +
        '<div id="recEmpty" class="empty-state" hidden><i class="bi ' + cfg.icon + '"></i><div>אין רישומים עדיין</div></div>';
      let data = rows;
      function draw() {
        page.querySelector('#recList').innerHTML = data.slice().reverse().map(x =>
          '<div class="tl-item"><span class="sev-dot mid"></span><div class="tl-main"><strong>' + esc(nameOf(x.student_id)) + '</strong> · ' +
          cfg.fields.map(f => esc(x[f.k])).filter(Boolean).join(' · ') + '</div><div class="tl-meta">' + esc(x.date || x.event_date || today()) + '</div>' +
          '<button class="mini danger" data-del="' + x.id + '"><i class="bi bi-trash"></i></button></div>').join('');
        page.querySelector('#recEmpty').hidden = data.length > 0;
        page.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
          const ok = await window.UI.confirm('למחוק?'); if (!ok) return;
          await del(cfg.table, Number(b.dataset.del)); data = data.filter(x => x.id != b.dataset.del); draw(); window.UI.toast('נמחק');
        }));
      }
      page.querySelector('#recSave').addEventListener('click', async () => {
        const sid = page.querySelector('[data-f="student_id"]').value;
        if (!sid) { window.UI.toast('בחר תלמיד', 'err'); return; }
        const row = { student_id: Number(sid), date: today() };
        cfg.fields.forEach(f => { row[f.k] = page.querySelector('[data-f="' + f.k + '"]').value.trim(); });
        const r = await add(cfg.table, row); if (!r.ok) { window.UI.toast('שגיאה', 'err'); return; }
        data = data.concat([row]); cfg.fields.forEach(f => page.querySelector('[data-f="' + f.k + '"]').value = '');
        draw(); window.UI.toast('נוסף');
      });
      draw();
    };
  }

  // ----- נוכחות (P/A/L לכל תלמיד ליום) -----
  async function renderAttendance(page) {
    const studs = await students();
    const state = {};
    page.innerHTML =
      '<div class="page-head"><button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button><h2>נוכחות</h2></div>' +
      '<div class="toolbar" style="grid-template-columns:auto 1fr"><input type="date" class="inp mb0" id="attDate" value="' + today() + '"><span class="count-line" id="attSum" style="align-self:center"></span></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>תלמיד</th><th>נוכחות</th></tr></thead><tbody id="attBody"></tbody></table></div>';
    function draw() {
      page.querySelector('#attBody').innerHTML = studs.map(s => {
        const v = state[s.id] || '';
        const btn = (val, lbl, cls) => '<button class="att-btn ' + cls + (v === val ? ' on' : '') + '" data-sid="' + s.id + '" data-v="' + val + '">' + lbl + '</button>';
        return '<tr><td><span class="ava">' + esc((s.name || '?').slice(0, 2)) + '</span> ' + esc(s.name) + '</td>' +
          '<td class="att-cell">' + btn('present', 'נוכח', 'p') + btn('late', 'איחור', 'l') + btn('absent', 'נעדר', 'a') + '</td></tr>';
      }).join('');
      const c = { present: 0, late: 0, absent: 0 };
      Object.values(state).forEach(v => c[v] != null && c[v]++);
      page.querySelector('#attSum').textContent = 'נוכחים ' + c.present + ' · איחורים ' + c.late + ' · נעדרים ' + c.absent;
      page.querySelectorAll('.att-btn').forEach(b => b.addEventListener('click', async () => {
        const sid = Number(b.dataset.sid), v = b.dataset.v, d = page.querySelector('#attDate').value;
        state[sid] = v; draw();
        const all = await list('attendance');
        for (const a of all) if (a.student_id == sid && a.date === d) await del('attendance', a.id);
        await add('attendance', { student_id: sid, date: d, status: v });
        window.UI.toast('נשמר');
      }));
    }
    async function loadDate() {
      Object.keys(state).forEach(k => delete state[k]);
      const d = page.querySelector('#attDate').value;
      (await list('attendance')).filter(a => a.date === d).forEach(a => { state[a.student_id] = a.status; });
      draw();
    }
    page.querySelector('#attDate').addEventListener('change', loadDate);
    loadDate();
  }

  // ----- לוח שנה עברי (תאריך היום) -----
  async function renderCalendar(page) {
    let heb = '';
    try { heb = new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch (_) {}
    const greg = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    page.innerHTML =
      '<div class="page-head"><button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button><h2>לוח שנה</h2></div>' +
      '<div class="qr-card" style="text-align:center"><h3 style="justify-content:center"><i class="bi bi-calendar3"></i> היום</h3>' +
      '<div style="font-size:1.6rem;font-weight:800;color:var(--primary-dark);margin:6px 0">' + esc(heb) + '</div>' +
      '<div style="color:var(--muted)">' + esc(greg) + '</div>' +
      '<p class="login-hint" style="margin-top:14px">תצוגת חודש מלאה ואירועים יתווספו בהמשך.</p></div>';
  }

  const R = window.PAGE_RENDERERS = window.PAGE_RENDERERS || {};
  R.tests = makeRecord({ table: 'tests', title: 'מבחנים', icon: 'bi-card-checklist', fields: [{ k: 'subject', label: 'פרשה / נושא' }, { k: 'grade', label: 'ציון', type: 'number' }] });
  R.functioning = makeRecord({ table: 'functioning', title: 'ציוני תפקוד', icon: 'bi-bar-chart-line', fields: [{ k: 'area', label: 'תחום' }, { k: 'score', label: 'ציון', type: 'number' }] });
  R.conversations = makeRecord({ table: 'conversations', title: 'שיחות עם תלמידים', icon: 'bi-chat-dots', fields: [{ k: 'summary', label: 'סיכום השיחה', wide: true }] });
  R.meetings = makeRecord({ table: 'meetings', title: 'אסיפות הורים', icon: 'bi-people', fields: [{ k: 'attendees', label: 'משתתפים' }, { k: 'summary', label: 'סיכום', wide: true }] });
  R.medical = makeRecord({ table: 'medications', title: 'רפואי — אלרגיות ותרופות', icon: 'bi-capsule', restricted: true, fields: [{ k: 'kind', label: 'סוג (אלרגיה/תרופה)' }, { k: 'name', label: 'שם' }, { k: 'details', label: 'פרטים', wide: true }] });
  R.attendance = renderAttendance;
  R.calendar = renderCalendar;
})();
