// behavior.js — חלק 4: מעקב התנהגות (דיווח מהיר + ציר-זמן) + קריאה + כתיבה.
// כל דיווח נשמר דרך window.db (Supabase) או דמו מקומי. audit נרשם בצד-שרת (עתידי).
(function () {
  'use strict';
  const DEMO = !window.sb;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  let demoCats = [{ id: 1, name: 'התנהגות למופת' }, { id: 2, name: 'הפרעה בשיעור' }, { id: 3, name: 'עזרה לחבר' }, { id: 4, name: 'איחור' }];
  let demoEvents = [
    { id: 1, student_id: 1, category_id: 1, severity: 'נמוכה', event_date: today(), note: 'עזר בסידור הכיתה' },
    { id: 2, student_id: 3, category_id: 2, severity: 'בינונית', event_date: today(), note: '' },
  ];
  let seq = 3;
  const demoReading = [], demoWriting = [];

  const sevClass = s => s === 'גבוהה' ? 'hi' : s === 'נמוכה' ? 'lo' : 'mid';

  async function students() { return (window.cv3Students ? await window.cv3Students.getStudents() : []); }
  async function cats() { if (DEMO) return demoCats.slice(); const r = await window.db.list('categories', { order: 'name' }); return r.data || []; }
  async function events() { if (DEMO) return demoEvents.slice(); const r = await window.db.list('behavior_events', { order: 'event_date' }); return (r.data || []).reverse(); }
  async function addEvent(row) { if (DEMO) { row.id = seq++; demoEvents.push(row); return { ok: true }; } return window.db.insert('behavior_events', row); }
  async function delEvent(id) { if (DEMO) { demoEvents = demoEvents.filter(e => e.id !== id); return { ok: true }; } return window.db.remove('behavior_events', id); }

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
      list = [Object.assign({ id: row.id }, row)].concat(list); page.querySelector('#qNote').value = '';
      draw(); window.UI.toast('דווח בהצלחה');
    });
    page.querySelector('#fStu').addEventListener('change', draw);
    draw();
  }

  // מחולל דף-לוג פשוט לקריאה/כתיבה (רמה + תאריך + הערה לתלמיד)
  function makeLog(store, title, icon) {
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
      function draw() {
        page.querySelector('#logList').innerHTML = store.slice().reverse().map(x =>
          '<div class="tl-item"><span class="sev-dot mid"></span><div class="tl-main"><strong>' + esc(nameOf(x.student_id)) + '</strong> · ' + esc(x.level) +
          (x.note ? ' <span class="tl-note">— ' + esc(x.note) + '</span>' : '') + '</div><div class="tl-meta">' + esc(x.date) + '</div></div>').join('');
        page.querySelector('#logEmpty').hidden = store.length > 0;
      }
      page.querySelector('#lSave').addEventListener('click', () => {
        const sid = page.querySelector('#lStu').value; if (!sid) { window.UI.toast('בחר תלמיד', 'err'); return; }
        store.push({ student_id: Number(sid), level: page.querySelector('#lLevel').value.trim(), note: page.querySelector('#lNote').value.trim(), date: today() });
        page.querySelector('#lLevel').value = ''; page.querySelector('#lNote').value = '';
        draw(); window.UI.toast('נוסף');
      });
      draw();
    };
  }

  window.PAGE_RENDERERS = window.PAGE_RENDERERS || {};
  window.PAGE_RENDERERS.behavior = renderBehavior;
  window.PAGE_RENDERERS.reading = makeLog(demoReading, 'קידום קריאה', 'bi-book');
  window.PAGE_RENDERERS.writing = makeLog(demoWriting, 'מעקב כתיבה', 'bi-pencil-square');
})();
