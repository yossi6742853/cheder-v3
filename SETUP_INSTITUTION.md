# שכפול המערכת למוסד חדש — צעד אחר צעד

אותו קוד משרת כל מוסד. כדי להקים מוסד חדש (הכל חינם) — 5 צעדים:

---

## 1. עותק של הקוד ל-GitHub (האתר)
- צור repo חדש ב-GitHub (או Fork לריפו הזה).
- העלה את כל הקבצים (index.html, css/, js/, supabase/, manifest, .nojekyll).
- הפעל **GitHub Pages**: Settings → Pages → Source = branch `main`, תיקייה `/ (root)`.
- האתר יעלה בכתובת `https://<user>.github.io/<repo>/`.

## 2. פרויקט Supabase חדש (הנתונים — חינם)
- היכנס ל-[supabase.com](https://supabase.com) → New Project (התוכנית החינמית מספיקה).
- שמור את הסיסמה של ה-DB במקום בטוח.

## 3. הקמת הטבלאות + שומר האבטחה
- ב-Supabase → **SQL Editor**.
- הדבק והרץ את התוכן של `supabase/schema.sql` (הטבלאות).
- הדבק והרץ את התוכן של `supabase/policies.sql` (ה-RLS — שומר האבטחה). **חובה!**

## 4. הגדרת אימות (מיילים)
- Supabase → Authentication → Providers → הפעל **Email** (עם Magic Link / OTP).
- Authentication → URL Configuration → הוסף את כתובת ה-GitHub Pages ל-Redirect URLs.

## 5. חיבור הקוד לנתונים
- Supabase → Project Settings → API → העתק את **Project URL** ואת **anon public key**.
- ערוך את `js/config.js`:
  ```js
  INSTANCE: 'maale-amos',
  INSTANCE_NAME: 'תלמוד תורה מעלה עמוס',
  SUPABASE_URL: 'https://xxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJ...',
  ```
- Commit + Push → GitHub Pages מתעדכן תוך דקה.

---

## הוספת המשתמש הראשון (מנהל)
1. הכנס לאתר → הזן מייל → קבל קוד/קישור כניסה.
2. ב-Supabase → Table Editor → טבלת `profiles` → מצא את השורה שלך → שנה `role` ל-`מנהל`.
   (מכאן המנהל מוסיף מורים ומקצה כיתות דרך מסך ההגדרות.)

---

## ✅ למה זה בטוח
- הנתונים ב-Supabase **פרטי** — לא בגיטהב, לא ציבורי.
- ה-`anon key` בקוד בטוח — ה-RLS חוסם כל גישה לא-מורשית **בצד-שרת**.
- כל מוסד = פרויקט Supabase נפרד → הפרדה מלאה בין המוסדות.
