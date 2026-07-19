// admin.js — חלק 7: הגדרות והרשאות (מנהל), שכר לימוד, בקשות תיקון, יומן פעולות.
(function () {
  'use strict';
  const DEMO = !window.sb;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const today = () => new Date().toISOString().slice(0, 10);

  let demoUsers = [
    { id: 1, name: 'מנהל המערכת', email: 'admin@local', role: 'מנהל' },
    { id: 2, name: 'מלמד כיתה א׳', email: 'melamed.a@local', role: 'מורה' },
    { id: 3, name: 'מלמד כיתה ב׳', email: 'melamed.b@local', role: 'מורה' },
  ];
  let demoAudit = [
    { id: 1, action: 'login', entity: '', detail: 'מנהל המערכת נכנס', created_at: today() + ' 08:12' },
    { id: 2, action: 'create', entity: 'behavior', detail: 'דיווח התנהגות נוסף', created_at: today() + ' 08:20' },
  ];
  let demoFeedback = [];
  let demoTuition = [];
  let fSeq = 1, tSeq = 1;

  async function renderSettings(page) {
    const classes = window.cv3Students ? await window.cv3Students.getClasses() : [];
    const roleSel = (u) => ['מנהל', 'מורה', 'צוות'].map(r => '<option' + (u.role === r ? ' selected' : '') + '>' + r + '</option>').join('');
    page.innerHTML =
      '<div class="page-head"><button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button><h2>הגדרות והרשאות</h2></div>' +
      // classes
      '<div class="qr-card"><h3><i class="bi bi-mortarboard"></i> כיתות</h3>' +
        '<div id="clsList" class="chip-list"></div>' +
        '<div class="qr-grid" style="grid-template-columns:1fr auto;margin-top:10px"><input class="inp mb0" id="newCls" placeholder="שם כיתה חדשה"><button class="btn-primary sm" id="addCls"><i class="bi bi-plus-lg"></i> הוסף</button></div></div>' +
      // staff
      '<div class="qr-card"><h3><i class="bi bi-people"></i> צוות והרשאות</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>שם</th><th>מייל</th><th>תפקיד</th></tr></thead><tbody id="usrBody"></tbody></table></div></div>' +
      // audit
      '<div class="qr-card"><h3><i class="bi bi-clock-history"></i> יומן פעולות</h3><div id="audList"></div></div>' +
      // feedback
      '<div class="qr-card"><h3><i class="bi bi-bug"></i> בקשות תיקון</h3><div class="qr-grid" style="grid-template-columns:auto 2fr auto"><select class="inp mb0" id="fbKind"><option value="bug">באג</option><option value="idea">רעיון</option></select><input class="inp mb0" id="fbBody" placeholder="תיאור…"><button class="btn-primary sm" id="fbSave"><i class="bi bi-send"></i> שלח</button></div><div id="fbList" style="margin-top:10px"></div></div>' +
      // about
      '<div class="qr-card"><h3><i class="bi bi-info-circle"></i> אודות</h3><ul class="about-list"><li>מערכת מעקב — תלמוד תורה · גרסה 0.1</li><li>ארכיטקטורה: GitHub Pages + Supabase (RLS)</li><li>מוסד: <b id="aboutInst"></b></li></ul></div>';

    const drawCls = () => { page.querySelector('#clsList').innerHTML = classes.map(c => '<span class="chip ok">' + esc(c.name) + '</span>').join('') || '<span class="tl-note">אין כיתות</span>'; };
    page.querySelector('#usrBody').innerHTML = demoUsers.map(u =>
      '<tr><td>' + esc(u.name) + '</td><td>' + esc(u.email) + '</td><td><select class="inp mb0 role-sel" data-uid="' + u.id + '">' + roleSel(u) + '</select></td></tr>').join('');
    page.querySelectorAll('.role-sel').forEach(s => s.addEventListener('change', () => { const u = demoUsers.find(x => x.id == s.dataset.uid); if (u) u.role = s.value; window.UI.toast('ההרשאה עודכנה'); }));
    page.querySelector('#audList').innerHTML = demoAudit.slice().reverse().map(a => '<div class="tl-item"><span class="sev-dot lo"></span><div class="tl-main">' + esc(a.detail) + '</div><div class="tl-meta">' + esc(a.created_at) + '</div></div>').join('');
    const drawFb = () => { page.querySelector('#fbList').innerHTML = demoFeedback.slice().reverse().map(f => '<div class="tl-item"><span class="sev-dot ' + (f.kind === 'bug' ? 'hi' : 'lo') + '"></span><div class="tl-main">' + (f.kind === 'bug' ? 'באג' : 'רעיון') + ' — ' + esc(f.body) + '</div></div>').join(''); };
    const ai = document.getElementById('aboutInst'); if (ai) ai.textContent = (window.CV3 || {}).INSTANCE_NAME || '';

    page.querySelector('#addCls').addEventListener('click', async () => {
      const n = page.querySelector('#newCls').value.trim(); if (!n) return;
      const r = await window.cv3Students.addClass(n); if (r.ok) { classes.push({ id: r.id || Date.now(), name: n }); page.querySelector('#newCls').value = ''; drawCls(); window.UI.toast('כיתה נוספה'); }
    });
    page.querySelector('#fbSave').addEventListener('click', () => {
      const body = page.querySelector('#fbBody').value.trim(); if (!body) return;
      demoFeedback.push({ id: fSeq++, kind: page.querySelector('#fbKind').value, body }); page.querySelector('#fbBody').value = ''; drawFb(); window.UI.toast('נשלח, תודה');
    });
    drawCls(); drawFb();
  }

  async function renderTuition(page) {
    const studs = window.cv3Students ? await window.cv3Students.getStudents() : [];
    const nameOf = id => { const s = studs.find(x => x.id == id); return s ? s.name : '—'; };
    const stuOpts = studs.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('');
    const ym = today().slice(0, 7);
    page.innerHTML =
      '<div class="page-head"><button class="back" onclick="showPage(\'home\')">→ חזרה לתפריט</button><h2>שכר לימוד</h2></div>' +
      '<div class="qr-card"><h3><i class="bi bi-cash-coin"></i> רישום תשלום/חוב</h3><div class="qr-grid" style="grid-template-columns:1.4fr .9fr .8fr .9fr auto">' +
        '<select class="inp mb0" id="tStu"><option value="">בחר תלמיד…</option>' + stuOpts + '</select>' +
        '<input class="inp mb0" id="tMonth" type="month" value="' + ym + '">' +
        '<input class="inp mb0" id="tAmt" type="number" placeholder="סכום ₪">' +
        '<select class="inp mb0" id="tStatus"><option value="due">חוב</option><option value="paid">שולם</option></select>' +
        '<button class="btn-primary sm" id="tSave"><i class="bi bi-plus-lg"></i> הוסף</button>' +
      '</div></div><div class="table-wrap"><table class="tbl"><thead><tr><th>תלמיד</th><th>חודש</th><th>סכום</th><th>סטטוס</th><th></th></tr></thead><tbody id="tBody"></tbody></table></div>';
    function draw() {
      page.querySelector('#tBody').innerHTML = demoTuition.map(t =>
        '<tr><td>' + esc(nameOf(t.student_id)) + '</td><td>' + esc(t.month) + '</td><td>' + (t.amount ? '₪' + esc(t.amount) : '') + '</td>' +
        '<td><button class="chip ' + (t.status === 'paid' ? 'ok' : 'off') + '" data-tog="' + t.id + '">' + (t.status === 'paid' ? 'שולם' : 'חוב') + '</button></td>' +
        '<td class="row-act"><button class="mini danger" data-del="' + t.id + '"><i class="bi bi-trash"></i></button></td></tr>').join('') ||
        '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:20px">אין רישומים</td></tr>';
      page.querySelectorAll('[data-tog]').forEach(b => b.addEventListener('click', () => { const t = demoTuition.find(x => x.id == b.dataset.tog); t.status = t.status === 'paid' ? 'due' : 'paid'; draw(); }));
      page.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { demoTuition = demoTuition.filter(x => x.id != b.dataset.del); draw(); window.UI.toast('נמחק'); }));
    }
    page.querySelector('#tSave').addEventListener('click', () => {
      const sid = page.querySelector('#tStu').value; if (!sid) { window.UI.toast('בחר תלמיד', 'err'); return; }
      demoTuition.push({ id: tSeq++, student_id: Number(sid), month: page.querySelector('#tMonth').value, amount: page.querySelector('#tAmt').value, status: page.querySelector('#tStatus').value });
      page.querySelector('#tAmt').value = ''; draw(); window.UI.toast('נוסף');
    });
    draw();
  }

  const R = window.PAGE_RENDERERS = window.PAGE_RENDERERS || {};
  R.settings = renderSettings;
  R.tuition = renderTuition;
})();
