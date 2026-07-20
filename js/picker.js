// picker.js — בורר תלמיד חכם: סינון לפי כיתה + חיפוש חופשי בהקלדה + בחירה.
// משותף לכל הקטגוריות/המודולים כדי שהחוויה תהיה אחידה (התנהגות, מבחנים, שיחות, קריאה, כתיבה, רפואי...).
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  async function load() {
    const studs = window.cv3Students ? await window.cv3Students.getStudents() : [];
    const classes = window.cv3Students ? await window.cv3Students.getClasses() : [];
    const has = new Set(studs.map(s => s.class_id));          // רק כיתות שיש בהן תלמידים מורשים
    return { studs, classes: classes.filter(c => has.has(c.id)) };
  }

  // HTML של שלושת הפקדים (כיתה · חיפוש · תלמיד). prefix ייחודי לכל בורר בעמוד.
  async function html(prefix, opts) {
    opts = opts || {};
    const { classes } = await load();
    const clsOpts = classes.map(c => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('');
    return '<div class="stu-pick" data-pick="' + esc(prefix) + '">' +
      '<select class="inp mb0 pk-class"><option value="">כל הכיתות</option>' + clsOpts + '</select>' +
      '<input class="inp mb0 pk-search" placeholder="🔍 חיפוש תלמיד בהקלדה…" autocomplete="off">' +
      '<select class="inp mb0 pk-stu"><option value="">' + esc(opts.placeholder || 'בחר תלמיד…') + '</option></select>' +
      '</div>';
  }

  // חיווט: מסנן את רשימת התלמידים חיה לפי כיתה + טקסט חיפוש. מחזיר API לשליטה.
  function wire(root, prefix, onChange) {
    const box = root.querySelector('.stu-pick[data-pick="' + prefix + '"]');
    if (!box) return { value: () => '', set: () => {}, reset: () => {}, focus: () => {}, classValue: () => '' };
    const clsSel = box.querySelector('.pk-class');
    const search = box.querySelector('.pk-search');
    const stuSel = box.querySelector('.pk-stu');
    const placeholder = stuSel.options[0] ? stuSel.options[0].text : 'בחר תלמיד…';
    let studs = [];
    function repop() {
      const cid = clsSel.value, q = (search.value || '').trim();
      const prev = stuSel.value;
      const filtered = studs.filter(s => (!cid || String(s.class_id) === cid) && (!q || (s.name || '').includes(q)));
      stuSel.innerHTML = '<option value="">' + esc(placeholder) + '</option>' +
        filtered.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('');
      if (prev && filtered.some(s => String(s.id) === prev)) stuSel.value = prev;
      else if (q && filtered.length === 1) stuSel.value = String(filtered[0].id);   // התאמה יחידה → בחירה אוטומטית
      if (onChange) onChange(stuSel.value);
    }
    load().then(d => { studs = d.studs; repop(); });
    clsSel.addEventListener('change', repop);
    search.addEventListener('input', repop);
    stuSel.addEventListener('change', () => onChange && onChange(stuSel.value));
    return {
      value: () => stuSel.value,
      set: v => { stuSel.value = String(v == null ? '' : v); },
      reset: () => { clsSel.value = ''; search.value = ''; repop(); },
      focus: () => search.focus(),
      classValue: () => clsSel.value,
    };
  }

  window.cv3Picker = { html, wire };
})();
