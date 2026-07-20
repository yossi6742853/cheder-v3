// config.js — ⚙️ הקובץ היחיד שעורכים לכל מוסד. זה מה שהופך את השלד ל"לשכפול".
// אחרי יצירת פרויקט Supabase (חינם): מדביקים כאן URL + anon key.
// ה-anon key בטוח לפרסום — הוא לא נותן כלום בלי אישור ה-RLS (שומר האבטחה).
window.CV3 = {
  INSTANCE: 'beit-hatalmud',          // מזהה המוסד (beit-hatalmud / maale-amos / ...)
  INSTANCE_NAME: 'בית התלמוד',        // שם לתצוגה

  SUPABASE_URL: 'https://dnnzuivhmsaahyhkeabz.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_lBNJoFytR80L0x9CeNtI_Q_mP00eeiu',   // publishable key — בטוח לפרסום, RLS מגן
};
// מצב הדגמה אוטומטי כשאין עדיין חיבור (מאפשר לראות את המסכים):
window.CV3.DEMO = !window.CV3.SUPABASE_URL || !window.CV3.SUPABASE_ANON_KEY;
