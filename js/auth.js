// auth.js — חלק 2: אימות (Supabase Auth) + הרשאות.
// אמת: OTP/Magic-Link במייל דרך Supabase (צד-שרת). במצב DEMO — כניסת צפייה לבחירת תפקיד.
// ההגנה האמיתית על הנתונים היא ה-RLS בצד-שרת; כאן זו רק חוויית משתמש.
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const DEMO = !window.sb;
  const A = { currentUser: null };

  function buildLoginPage() {
    if ($('#page-login')) return;
    const sec = document.createElement('section');
    sec.className = 'page';
    sec.id = 'page-login';
    sec.innerHTML =
      '<div class="login-wrap"><div class="login-card">' +
        '<div class="login-logo"><i class="bi bi-mortarboard-fill"></i></div>' +
        '<h2>כניסה למערכת</h2>' +
        '<p class="login-sub">מערכת מעקב — תלמוד תורה</p>' +
        '<div id="loginReal"' + (DEMO ? ' hidden' : '') + '>' +
          '<label class="lbl">כתובת מייל</label>' +
          '<input type="email" id="loginEmail" class="inp" placeholder="name@example.com" autocomplete="email">' +
          '<button class="btn-primary" id="loginSend"><i class="bi bi-envelope"></i> שלח קישור כניסה</button>' +
          '<div id="loginMsg" class="login-msg"></div>' +
          '<p class="login-hint">יישלח קישור/קוד חד-פעמי למייל. אין סיסמאות.</p>' +
        '</div>' +
        '<div id="loginDemo"' + (DEMO ? '' : ' hidden') + '>' +
          '<div class="demo-note"><i class="bi bi-info-circle"></i> מצב הדגמה — בחר תפקיד לצפייה במסכים.</div>' +
          '<label class="lbl">תפקיד לצפייה</label>' +
          '<select id="demoRole" class="inp"><option value="מנהל">מנהל</option><option value="מורה">מורה</option></select>' +
          '<button class="btn-primary" id="demoEnter"><i class="bi bi-box-arrow-in-left"></i> כניסה להדגמה</button>' +
        '</div>' +
      '</div></div>';
    $('#pages').appendChild(sec);
    if (!DEMO) {
      $('#loginSend').addEventListener('click', sendOtp);
      $('#loginEmail').addEventListener('keydown', e => { if (e.key === 'Enter') sendOtp(); });
    } else {
      $('#demoEnter').addEventListener('click', () => {
        const role = $('#demoRole').value;
        setUser({ id: role === 'מורה' ? 2 : 1, name: role === 'מורה' ? 'מלמד כיתה א׳' : 'משתמש הדגמה', role: role, email: 'demo@local' });
      });
    }
  }

  async function sendOtp() {
    const email = ($('#loginEmail').value || '').trim();
    const msg = $('#loginMsg');
    if (!email) { msg.textContent = 'נא להזין כתובת מייל.'; return; }
    msg.textContent = 'שולח…';
    const { error } = await window.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href } });
    msg.textContent = error ? ('שגיאה: ' + error.message) : 'נשלח קישור כניסה למייל שלך — בדוק את תיבת הדואר.';
  }

  async function setUser(u) {
    A.currentUser = u; window.currentUser = u;
    A.scope = null;                    // null = מנהל (הכל); מערך = כיתות מורשות למורה
    if (u.role !== 'מנהל' && window.store) {
      try { const acc = await window.store.list('user_class_access', { eq: { user_id: u.id } }); A.scope = acc.map(x => x.class_id); } catch (_) { A.scope = []; }
    }
    renderUserInfo();
    filterByPermissions();
    if (window.showPage) window.showPage('home');
  }

  function renderUserInfo() {
    const box = $('#userInfo');
    if (!box) return;
    if (A.currentUser) {
      box.innerHTML = '<span class="ui-name"><i class="bi bi-person-circle"></i> ' +
        (A.currentUser.name || '') + ' · ' + (A.currentUser.role || '') + '</span>' +
        '<button class="icon-btn" id="logoutBtn" title="יציאה" aria-label="יציאה"><i class="bi bi-box-arrow-right"></i></button>';
      const lb = $('#logoutBtn'); if (lb) lb.addEventListener('click', logout);
      box.hidden = false;
    } else { box.innerHTML = ''; box.hidden = true; }
  }

  function filterByPermissions() {
    const u = A.currentUser; if (!u) return;
    const isAdmin = u.role === 'מנהל';
    (window.MODULES || []).forEach(m => {
      const allowed = isAdmin || !m.adminOnly;
      const tile = document.querySelector('.tile[data-id="' + m.id + '"]');
      if (tile) tile.style.display = allowed ? '' : 'none';
      if (!allowed) { const p = document.getElementById('page-' + m.id); if (p) p.classList.remove('active'); }
    });
  }

  async function logout() {
    if (!DEMO && window.sb) { try { await window.sb.auth.signOut(); } catch (_) {} }
    A.currentUser = null; window.currentUser = null;
    renderUserInfo();
    if (window.showPage) window.showPage('login');
  }

  async function loadProfile(user) {
    let role = 'צוות', name = user.email;
    try {
      const { data } = await window.sb.from('profiles').select('*').eq('id', user.id).single();
      if (data) { role = data.role || 'צוות'; name = data.name || user.email; }
    } catch (_) {}
    setUser({ id: user.id, email: user.email, name, role });
  }

  async function init() {
    buildLoginPage();
    renderUserInfo();
    if (DEMO) { if (window.showPage) window.showPage('login'); return; }
    try {
      const { data: { session } } = await window.sb.auth.getSession();
      if (session && session.user) await loadProfile(session.user);
      else if (window.showPage) window.showPage('login');
      window.sb.auth.onAuthStateChange(async (_e, s) => {
        if (s && s.user) await loadProfile(s.user);
        else { A.currentUser = null; window.currentUser = null; renderUserInfo(); if (window.showPage) window.showPage('login'); }
      });
    } catch (_) { if (window.showPage) window.showPage('login'); }
  }

  window.Auth = { init: init, logout: logout, get currentUser() { return A.currentUser; }, scopeClasses: function () { return A.scope; }, hasPermission: function (m) { const u = A.currentUser; if (!u) return false; return u.role === 'מנהל' || !m.adminOnly; } };
})();
