// behavior.js — חלק 4: מעקב התנהגות (דיווח מהיר + ציר-זמן) + קריאה + כתיבה.
// כל דיווח נשמר דרך window.db (Supabase) או דמו מקומי. audit נרשם בצד-שרת (עתידי).
(function () {
  'use strict';
  const DEMO = !window.sb;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  const sevClass = s => s === 'גבוהה' ? 'hi' : s === 'נמוכה' ? 'lo' : 'mid';

  // כל הנתונים דרך המאגר המרכזי (store.js)
  async function students() { return (window.cv3Students ? await window.cv3Students.getStudents() : []); }
  async function cats() { return window.store.list('categories'); }
  async function events() {
    let ev = (await window.store.list('behavior_events')).slice().reverse();
    const ids = window.cv3Students ? await window.cv3Students.accessibleIds() : null;
    if (ids) ev = ev.filter(e => ids.includes(e.student_id));
    return ev;
  }
  async function addEvent(row) { const r = await window.store.add('behavior_events', row); return { ok: r.ok, data: r.data }; }
  async function delEvent(id) { return window.store.remove('behavior_events', id); }

  async function renderBehavior(page) {
    const [studs, cs, evs] = await Promise.all([students(), cats(), events()]);
    const nameOf = id => { const s = studs.find(x => x.id == id); return s ? s.name : '—'; };
    const catOf = id => { const c = cs.find(x => x.id == id); return c ? c.name : ''; };
    const stuOpts = studs.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('');
    const catOpts = cs.map(c => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('');
    page.innerHTML =
      '<div class="page-head"><button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button><h2>מעקב התנהגות</h2></div>' +
      '<div class="qr-card"><h3><i class="bi bi-lightning-charge"></i> דיווח מהיר</h3>' +
        '<div class="qr-grid">' +
          '<select class="inp mb0" id="qStu"><option value="">בחר תלמיד…</option>' + stuOpts + '</select>' +
          '<select class="inp mb0" id="qCat"><option value="">קטגוריה…</option>' + catOpts + '</select>' +
          '<select class="inp mb0" id="qSev"><option>נמוכה</option><option selected>בינונית</option><option>גבוהה</option></select>' +
          '<input class="inp mb0" id="qNote" placeholder="הערה (רשות)">' +
          '<button class="btn-primary sm" id="qSave"><i class="bi bi-plus-lg"></i> דיווח</button>' +
        '</div></div>' +
      '<div class="toolbar" style="grid-template-columns:1fr auto"><select class="inp mb0" id="fStu"><option value="">כל התלמידים</option>' + stuOpts + '</select><span class="count-line" id="evCount" style="align-self:center"></span></div>' +
      '<div id="timeline"></div>' +
      '<div id="evEmpty" class="empty-state" hidden><i class="bi bi-clipboard-check"></i><div>אין דיווחים עדיין — השתמש בדיווח המהיר למעלה</div></div>';

    let list = evs;
    function draw() {
      const f = page.querySelector('#fStu').value;
      const rows = f ? list.filter(e => String(e.student_id) === f) : list;
      page.querySelector('#timeline').innerHTML = rows.map(e =>
        '<div class="tl-item"><span class="sev-dot ' + sevClass(e.severity) + '"></span>' +
        '<div class="tl-main"><strong>' + esc(nameOf(e.student_id)) + '</strong> · ' + esc(catOf(e.category_id)) +
        (e.note ? ' <span class="tl-note">— ' + esc(e.note) + '</span>' : '') + '</div>' +
        '<div class="tl-meta">' + esc(e.event_date) + '</div>' +
        '<button class="mini danger" data-del="' + e.id + '"><i class="bi bi-trash"></i></button></div>').join('');
      page.querySelector('#evCount').textContent = rows.length + ' דיווחים';
      page.querySelector('#evEmpty').hidden = rows.length > 0;
      page.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
        const ok = await window.UI.confirm('למחוק את הדיווח?'); if (!ok) return;
        await delEvent(Number(b.dataset.del)); list = list.filter(e => e.id != b.dataset.del); draw(); window.UI.toast('נמחק');
      }));
    }
    page.querySelector('#qSave').addEventListener('click', async () => {
      const sid = page.querySelector('#qStu').value, cid = page.querySelector('#qCat').value;
      if (!sid) { window.UI.toast('בחר תלמיד', 'err'); return; }
      const row = { student_id: Number(sid), category_id: cid ? Number(cid) : null, severity: page.querySelector('#qSev').value, event_date: today(), note: page.querySelector('#qNote').value.trim() };
      const r = await addEvent(row); if (!r.ok) { window.UI.toast('שגיאה', 'err'); return; }
      list = [(r.data && r.data[0]) || row].concat(list);
      page.querySelector('#qNote').value = ''; page.querySelector('#qCat').selectedIndex = 0; page.querySelector('#qSev').selectedIndex = 1;
      draw(); window.UI.toast('דווח בהצלחה');
    });
    page.querySelector('#fStu').addEventListener('change', draw);
    draw();
  }

  // מחולל דף-לוג פשוט לקריאה/כתיבה (רמה + תאריך + הערה לתלמיד)
  function makeLog(table, title, icon) {
    return async function (page) {
      const studs = await students();
      const nameOf = id => { const s = studs.find(x => x.id == id); return s ? s.name : '—'; };
      const stuOpts = studs.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('');
      page.innerHTML =
        '<div class="page-head"><button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button><h2>' + title + '</h2></div>' +
        '<div class="qr-card"><h3><i class="bi ' + icon + '"></i> רישום חדש</h3><div class="qr-grid">' +
          '<select class="inp mb0" id="lStu"><option value="">בחר תלמיד…</option>' + stuOpts + '</select>' +
          '<input class="inp mb0" id="lLevel" placeholder="רמה / הישג">' +
          '<input class="inp mb0" id="lNote" placeholder="הערה (רשות)">' +
          '<button class="btn-primary sm" id="lSave"><i class="bi bi-plus-lg"></i> הוסף</button>' +
        '</div></div><div id="logList"></div>' +
        '<div id="logEmpty" class="empty-state" hidden><i class="bi ' + icon + '"></i><div>אין רישומים עדיין</div></div>';
      let data = await window.store.list(table);
      const _ids = window.cv3Students ? await window.cv3Students.accessibleIds() : null;
      if (_ids) data = data.filter(x => _ids.includes(x.student_id));
      function draw() {
        page.querySelector('#logList').innerHTML = data.slice().reverse().map(x =>
          '<div class="tl-item"><span class="sev-dot mid"></span><div class="tl-main"><strong>' + esc(nameOf(x.student_id)) + '</strong> · ' + esc(x.level) +
          (x.note ? ' <span class="tl-note">— ' + esc(x.note) + '</span>' : '') + '</div><div class="tl-meta">' + esc(x.date) + '</div></div>').join('');
        page.querySelector('#logEmpty').hidden = data.length > 0;
      }
      page.querySelector('#lSave').addEventListener('click', async () => {
        const sid = page.querySelector('#lStu').value; if (!sid) { window.UI.toast('בחר תלמיד', 'err'); return; }
        const row = { student_id: Number(sid), level: page.querySelector('#lLevel').value.trim(), note: page.querySelector('#lNote').value.trim(), date: today() };
        const r = await window.store.add(table, row);
        data = data.concat([(r.data && r.data[0]) || row]);
        page.querySelector('#lLevel').value = ''; page.querySelector('#lNote').value = '';
        draw(); window.UI.toast('נוסף');
      });
      draw();
    };
  }

  window.PAGE_RENDERERS = window.PAGE_RENDERERS || {};
  window.PAGE_RENDERERS.behavior = renderBehavior;
  window.PAGE_RENDERERS.reading = makeLog('reading', 'קידום קריאה', 'bi-book');
  window.PAGE_RENDERERS.writing = makeLog('writing', 'מעקב כתיבה', 'bi-pencil-square');
})();
