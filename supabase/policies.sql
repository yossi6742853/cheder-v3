-- cheder-v3 · RLS — שומר האבטחה. הרץ אחרי schema.sql.
-- עיקרון: deny-by-default. מנהל רואה הכל; מורה רק את הכיתות שהוקצו לו; רפואי מוגבל.

-- ===== פונקציות עזר (SECURITY DEFINER — עוקפות RLS כדי למנוע רקורסיה) =====
create or replace function public.my_role() returns text
  language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() and active $$;

create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() = 'מנהל', false) $$;

create or replace function public.has_class_access(cid bigint) returns boolean
  language sql stable security definer set search_path = public as
$$ select public.is_admin()
     or exists (select 1 from public.user_class_access u where u.user_id = auth.uid() and u.class_id = cid)
     or exists (select 1 from public.classes c where c.id = cid and c.melamed = auth.uid()) $$;

create or replace function public.can_see_student(sid bigint) returns boolean
  language sql stable security definer set search_path = public as
$$ select public.is_admin()
     or exists (select 1 from public.students s where s.id = sid and public.has_class_access(s.class_id)) $$;

-- ===== הפעלת RLS על כל הטבלאות =====
alter table public.profiles          enable row level security;
alter table public.classes           enable row level security;
alter table public.user_class_access enable row level security;
alter table public.students          enable row level security;
alter table public.categories        enable row level security;
alter table public.behavior_events   enable row level security;
alter table public.attendance        enable row level security;
alter table public.tests             enable row level security;
alter table public.functioning       enable row level security;
alter table public.medications       enable row level security;
alter table public.conversations     enable row level security;
alter table public.meetings          enable row level security;
alter table public.reading           enable row level security;
alter table public.writing           enable row level security;
alter table public.tuition           enable row level security;
alter table public.feedback          enable row level security;
alter table public.audit_log         enable row level security;

-- ===== profiles =====
create policy prof_self_read  on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy prof_admin_all  on public.profiles for all    using (public.is_admin()) with check (public.is_admin());

-- ===== classes / access =====
create policy cls_read  on public.classes for select using (public.has_class_access(id));
create policy cls_admin on public.classes for all    using (public.is_admin()) with check (public.is_admin());
create policy uca_admin on public.user_class_access for all using (public.is_admin()) with check (public.is_admin());
create policy uca_self  on public.user_class_access for select using (user_id = auth.uid() or public.is_admin());

-- ===== categories (משותף לכולם לקריאה; שינוי למנהל) =====
create policy cat_read  on public.categories for select using (auth.uid() is not null);
create policy cat_admin on public.categories for all    using (public.is_admin()) with check (public.is_admin());

-- ===== students =====
create policy stu_read on public.students for select using (public.has_class_access(class_id));
create policy stu_ins  on public.students for insert with check (public.has_class_access(class_id));
create policy stu_upd  on public.students for update using (public.has_class_access(class_id)) with check (public.has_class_access(class_id));
create policy stu_del  on public.students for delete using (public.is_admin());

-- ===== מקרו לוגי לטבלאות תלויות-תלמיד (מיושם פרטנית לכל טבלה) =====
-- behavior_events
create policy beh_read on public.behavior_events for select using (public.can_see_student(student_id));
create policy beh_ins  on public.behavior_events for insert with check (public.can_see_student(student_id));
create policy beh_upd  on public.behavior_events for update using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));
create policy beh_del  on public.behavior_events for delete using (public.can_see_student(student_id));
-- attendance
create policy att_read on public.attendance for select using (public.can_see_student(student_id));
create policy att_ins  on public.attendance for insert with check (public.can_see_student(student_id));
create policy att_upd  on public.attendance for update using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));
create policy att_del  on public.attendance for delete using (public.can_see_student(student_id));
-- tests
create policy tst_read on public.tests for select using (public.can_see_student(student_id));
create policy tst_ins  on public.tests for insert with check (public.can_see_student(student_id));
create policy tst_upd  on public.tests for update using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));
create policy tst_del  on public.tests for delete using (public.can_see_student(student_id));
-- functioning
create policy fnc_read on public.functioning for select using (public.can_see_student(student_id));
create policy fnc_all  on public.functioning for all using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));
-- conversations
create policy cnv_all  on public.conversations for all using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));
-- meetings
create policy mtg_all  on public.meetings for all using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));
-- reading
create policy rdg_all  on public.reading for all using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));
-- writing
create policy wrt_all  on public.writing for all using (public.can_see_student(student_id)) with check (public.can_see_student(student_id));

-- ===== רפואי — מוגבל: קריאה לפי כיתה, שינוי למנהל בלבד =====
create policy med_read on public.medications for select using (public.can_see_student(student_id));
create policy med_write on public.medications for all using (public.is_admin()) with check (public.is_admin());

-- ===== שכר לימוד — מנהל בלבד =====
create policy tui_admin on public.tuition for all using (public.is_admin()) with check (public.is_admin());

-- ===== feedback =====
create policy fb_ins  on public.feedback for insert with check (auth.uid() is not null);
create policy fb_read on public.feedback for select using (public.is_admin() or user_id = auth.uid());

-- ===== audit_log — קריאה למנהל; כתיבה לכל מאומת (רישום פעולות) =====
create policy aud_read on public.audit_log for select using (public.is_admin());
create policy aud_ins  on public.audit_log for insert with check (auth.uid() is not null);
