// config.js — ⚙️ הקובץ היחיד שעורכים לכל מוסד. זה מה שהופך את השלד ל"לשכפול".
// אחרי יצירת פרויקט Supabase (חינם): מדביקים כאן URL + anon key.
// ה-anon key בטוח לפרסום — הוא לא נותן כלום בלי אישור ה-RLS (שומר האבטחה).
window.CV3 = {
  INSTANCE: 'beit-hatalmud',          // מזהה המוסד (beit-hatalmud / maale-amos / ...)
  INSTANCE_NAME: 'בית התלמוד',        // שם לתצוגה

  SUPABASE_URL: '',                   // לדוגמה: https://abcd1234.supabase.co
  SUPABASE_ANON_KEY: '',              // לדוגמה: eyJhbGciOi...
};
// מצב הדגמה אוטומטי כשאין עדיין חיבור (מאפשר לראות את המסכים):
window.CV3.DEMO = !window.CV3.SUPABASE_URL || !window.CV3.SUPABASE_ANON_KEY;
