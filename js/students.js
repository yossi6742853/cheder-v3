// students.js — חלק 3: תלמידים וכיתות. רשימה + חיפוש/סינון + הוספה/עריכה/מחיקה + CSV.
// נתונים דרך window.db (Supabase) או דמו מקומי במצב DEMO.
(function () {
  'use strict';
  const DEMO = !window.sb;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // --- נתוני דמו (שמות פיקטיביים בלבד, ללא PII אמיתי) ---
  let demoClasses = [{ id: 1, name: 'כיתה א׳' }, { id: 2, name: 'כיתה ב׳' }, { id: 3, name: 'כיתה ג׳' }];
  let demoStudents = [
    { id: 1, name: 'תלמיד לדוגמה א׳', class_id: 1, parent_name: 'משפחה לדוגמה', parent_phone: '050-0000001', status: 'פעיל' },
    { id: 2, name: 'תלמיד לדוגמה ב׳', class_id: 1, parent_name: 'משפחה לדוגמה', parent_phone: '050-0000002', status: 'פעיל' },
    { id: 3, name: 'תלמיד לדוגמה ג׳', class_id: 2, parent_name: 'משפחה לדוגמה', parent_phone: '050-0000003', status: 'לא פעיל' },
  ];
  let demoSeq = 4;

  async function getClasses() {
    if (DEMO) return demoClasses.slice();
    const r = await window.db.list('classes', { order: 'name' });
    return r.data || [];
  }
  async function getStudents() {
    if (DEMO) return demoStudents.slice();
    const r = await window.db.list('students', { order: 'name' });
    return r.data || [];
  }
  async function saveStudent(row) {
    if (DEMO) {
      if (row.id) { const i = demoStudents.findIndex(s => s.id === row.id); if (i >= 0) demoStudents[i] = Object.assign({}, demoStudents[i], row); }
      else { row.id = demoSeq++; demoStudents.push(row); }
      return { ok: true };
    }
    return row.id ? window.db.update('students', row.id, row) : window.db.insert('students', row);
  }
  async function removeStudent(id) {
    if (DEMO) { demoStudents = demoStudents.filter(s => s.id !== id); return { ok: true }; }
    return window.db.remove('students', id);
  }

  const classNameOf = (classes, id) => { const c = classes.find(x => x.id === id); return c ? c.name : ''; };

  async function render(page) {
    const [students, classes] = await Promise.all([getStudents(), getClasses()]);
    page.innerHTML =
      '<div class="page-head">' +
        '<button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button>' +
        '<h2>תלמידים</h2>' +
        '<div class="head-actions">' +
          '<button class="btn-primary sm" id="stuAdd"><i class="bi bi-plus-lg"></i> תלמיד חדש</button>' +
          '<button class="btn-ghost sm" id="stuCsv"><i class="bi bi-download"></i> ייצוא CSV</button>' +
        '</div>' +
      '</div>' +
      '<div class="toolbar">' +
        '<input type="search" class="inp mb0" id="stuSearch" placeholder="חיפוש תלמיד / הורה / טלפון…">' +
        '<select class="inp mb0" id="stuClass"><option value="">כל הכיתות</option>' +
          classes.map(c => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('') + '</select>' +
        '<select class="inp mb0" id="stuStatus"><option value="">כל הסטטוסים</option><option value="פעיל">פעיל</option><option value="לא פעיל">לא פעיל</option></select>' +
      '</div>' +
      '<div class="count-line" id="stuCount"></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>שם</th><th>כיתה</th><th>הורה</th><th>טלפון</th><th>סטטוס</th><th></th>' +
      '</tr></thead><tbody id="stuBody"></tbody></table></div>' +
      '<div id="stuEmpty" class="empty-state" hidden><i class="bi bi-people"></i><div>אין תלמידים להצגה</div></div>';

    function draw() {
      const q = (page.querySelector('#stuSearch').value || '').trim();
      const cf = page.querySelector('#stuClass').value;
      const sf = page.querySelector('#stuStatus').value;
      let rows = students;
      if (q) rows = rows.filter(s => [s.name, s.parent_name, s.parent_phone].join(' ').includes(q));
      if (cf) rows = rows.filter(s => String(s.class_id) === cf);
      if (sf) rows = rows.filter(s => (s.status || '') === sf);
      const body = page.querySelector('#stuBody');
      body.innerHTML = rows.map(s =>
        '<tr>' +
        '<td><span class="ava">' + esc((s.name || '?').slice(0, 2)) + '</span> ' + esc(s.name) + '</td>' +
        '<td>' + esc(classNameOf(classes, s.class_id)) + '</td>' +
        '<td>' + esc(s.parent_name) + '</td>' +
        '<td>' + (s.parent_phone ? '<a href="tel:' + esc(s.parent_phone) + '">' + esc(s.parent_phone) + '</a>' : '') + '</td>' +
        '<td><span class="chip ' + (s.status === 'פעיל' ? 'ok' : 'off') + '">' + esc(s.status || '') + '</span></td>' +
        '<td class="row-act"><button class="mini" data-view="' + s.id + '" title="פרטים"><i class="bi bi-eye"></i></button>' +
        '<button class="mini" data-edit="' + s.id + '" title="עריכה"><i class="bi bi-pencil"></i></button>' +
        '<button class="mini danger" data-del="' + s.id + '" title="מחיקה"><i class="bi bi-trash"></i></button></td>' +
        '</tr>').join('');
      page.querySelector('#stuCount').textContent = rows.length + ' מתוך ' + students.length + ' תלמידים';
      page.querySelector('#stuEmpty').hidden = rows.length > 0;
      body.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => openDetail(students.find(s => s.id == b.dataset.view))));
      body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openForm(students.find(s => s.id == b.dataset.edit))));
      body.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => del(students.find(s => s.id == b.dataset.del))));
    }

    function openDetail(s) {
      if (!s) return;
      const row = (lbl, val) => val ? '<div class="det-row"><span class="det-lbl">' + lbl + '</span><span class="det-val">' + esc(val) + '</span></div>' : '';
      const body =
        '<div class="det-head"><span class="ava lg">' + esc((s.name || '?').slice(0, 2)) + '</span>' +
        '<div><div class="det-name">' + esc(s.name) + '</div>' +
        '<span class="chip ' + (s.status === 'פעיל' ? 'ok' : 'off') + '">' + esc(s.status || '') + '</span></div></div>' +
        '<div class="det-grid">' +
          row('כיתה', classNameOf(classes, s.class_id)) +
          row('שם הורה', s.parent_name) +
          row('טלפון', s.parent_phone) +
          row('הערות', s.notes) +
        '</div>' +
        '<div class="det-actions">' +
          '<button class="btn-ghost sm" data-go="behavior"><i class="bi bi-clipboard-check"></i> התנהגות</button>' +
          '<button class="btn-ghost sm" data-go="attendance"><i class="bi bi-calendar-check"></i> נוכחות</button>' +
          '<button class="btn-ghost sm" data-go="tests"><i class="bi bi-card-checklist"></i> מבחנים</button>' +
        '</div>';
      const m = window.UI.modal({ title: 'כרטיס תלמיד', bodyHTML: body });
      m.el.querySelectorAll('[data-go]').forEach(btn => btn.addEventListener('click', () => { m.close(); showPage(btn.dataset.go); }));
    }

    function openForm(existing) {
      const s = existing || {};
      const classOpts = classes.map(c => '<option value="' + c.id + '"' + (s.class_id === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
      const body =
        '<div class="form-grid">' +
        '<label class="fld"><span>שם התלמיד *</span><input class="inp mb0" id="f_name" value="' + esc(s.name) + '"></label>' +
        '<label class="fld"><span>כיתה</span><select class="inp mb0" id="f_class"><option value="">—</option>' + classOpts + '</select></label>' +
        '<label class="fld"><span>שם הורה</span><input class="inp mb0" id="f_pname" value="' + esc(s.parent_name) + '"></label>' +
        '<label class="fld"><span>טלפון הורה</span><input class="inp mb0" id="f_phone" value="' + esc(s.parent_phone) + '"></label>' +
        '<label class="fld"><span>סטטוס</span><select class="inp mb0" id="f_status"><option' + (s.status !== 'לא פעיל' ? ' selected' : '') + '>פעיל</option><option' + (s.status === 'לא פעיל' ? ' selected' : '') + '>לא פעיל</option></select></label>' +
        '<label class="fld fld-wide"><span>הערות</span><textarea class="inp mb0" id="f_notes" rows="2">' + esc(s.notes) + '</textarea></label>' +
        '</div>';
      window.UI.modal({
        title: existing ? 'עריכת תלמיד' : 'תלמיד חדש', bodyHTML: body, saveLabel: 'שמירה',
        onSave: async (m) => {
          const name = m.querySelector('#f_name').value.trim();
          if (!name) { window.UI.toast('נא להזין שם', 'err'); return false; }
          const row = {
            name,
            class_id: m.querySelector('#f_class').value ? Number(m.querySelector('#f_class').value) : null,
            parent_name: m.querySelector('#f_pname').value.trim(),
            parent_phone: m.querySelector('#f_phone').value.trim(),
            status: m.querySelector('#f_status').value,
            notes: m.querySelector('#f_notes').value.trim(),
          };
          if (existing) row.id = existing.id;
          const r = await saveStudent(row);
          if (!r.ok) { window.UI.toast('שגיאה: ' + (r.error || ''), 'err'); return false; }
          window.UI.toast(existing ? 'עודכן' : 'נוסף תלמיד');
          if (existing) Object.assign(existing, row); else students.push(row);
          draw();
          return true;
        },
      });
    }

    async function del(s) {
      if (!s) return;
      const ok = await window.UI.confirm('למחוק את "' + esc(s.name) + '"? הפעולה אינה הפיכה.');
      if (!ok) return;
      const r = await removeStudent(s.id);
      if (!r.ok) { window.UI.toast('שגיאה במחיקה', 'err'); return; }
      const i = students.indexOf(s); if (i >= 0) students.splice(i, 1);
      window.UI.toast('נמחק'); draw();
    }

    function exportCsv() {
      const head = ['שם', 'כיתה', 'הורה', 'טלפון', 'סטטוס'];
      const lines = [head.join(',')].concat(students.map(s =>
        [s.name, classNameOf(classes, s.class_id), s.parent_name, s.parent_phone, s.status].map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')));
      const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'students.csv'; a.click();
    }

    page.querySelector('#stuAdd').addEventListener('click', () => openForm(null));
    page.querySelector('#stuCsv').addEventListener('click', exportCsv);
    ['#stuSearch', '#stuClass', '#stuStatus'].forEach(sel => page.querySelector(sel).addEventListener('input', draw));
    draw();
  }

  async function addClass(name) {
    if (DEMO) { const id = (demoClasses.length ? Math.max.apply(null, demoClasses.map(c => c.id)) : 0) + 1; demoClasses.push({ id, name }); return { ok: true, id }; }
    return window.db.insert('classes', { name });
  }
  window.cv3Students = { getStudents: getStudents, getClasses: getClasses, addClass: addClass };
  window.PAGE_RENDERERS = window.PAGE_RENDERERS || {};
  window.PAGE_RENDERERS.students = render;
})();
