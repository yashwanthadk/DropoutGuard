-- DropoutGuard (AIET) Supabase Database Schema
-- Run this script once in your Supabase SQL Editor (Project: esoermwtzkkyrubfneyy)
-- to create the tables, constraints, indexes, and access policies.

create table if not exists public.classes (
  id text primary key,
  name text not null,
  teacher_id text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id text primary key,
  name text not null,
  class_id text not null references public.classes(id) on delete cascade,
  roll_number text not null,
  parent_name text not null,
  parent_phone text not null,
  created_at timestamptz not null default now(),
  unique (class_id, roll_number)
);

create table if not exists public.attendance_records (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  date date not null,
  status text not null check (status in ('Present', 'Absent', 'Late')),
  saved_at timestamptz not null default now(),
  saved_by text,
  unique (student_id, date)
);

create table if not exists public.follow_ups (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  date date not null,
  action_type text not null check (action_type in ('Call Parent', 'Counselling', 'Home Visit')),
  notes text not null,
  status text not null check (status in ('Open', 'Resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_students_class_id on public.students(class_id);
create index if not exists idx_attendance_date on public.attendance_records(date desc);
create index if not exists idx_attendance_student_id on public.attendance_records(student_id);
create index if not exists idx_follow_ups_student_id on public.follow_ups(student_id);

-- Helpful read-only view for inspecting attendance alongside student and class names in Supabase
create or replace view public.attendance_with_student as
select
  a.id,
  a.date,
  c.name as class_name,
  s.roll_number,
  s.name as student_name,
  a.status,
  a.saved_at,
  a.saved_by,
  a.student_id,
  s.class_id
from public.attendance_records a
join public.students s on s.id = a.student_id
join public.classes c on c.id = s.class_id
order by a.date desc, c.name asc, s.roll_number asc;

-- Enable Row Level Security
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.attendance_records enable row level security;
alter table public.follow_ups enable row level security;

-- Allow DropoutGuard client requests using the project's publishable key
drop policy if exists "Allow public read classes" on public.classes;
create policy "Allow public read classes" on public.classes for select to anon, authenticated using (true);
drop policy if exists "Allow public write classes" on public.classes;
create policy "Allow public write classes" on public.classes for all to anon, authenticated using (true) with check (true);

drop policy if exists "Allow public read students" on public.students;
create policy "Allow public read students" on public.students for select to anon, authenticated using (true);
drop policy if exists "Allow public write students" on public.students;
create policy "Allow public write students" on public.students for all to anon, authenticated using (true) with check (true);

drop policy if exists "Allow public read attendance" on public.attendance_records;
create policy "Allow public read attendance" on public.attendance_records for select to anon, authenticated using (true);
drop policy if exists "Allow public write attendance" on public.attendance_records;
create policy "Allow public write attendance" on public.attendance_records for all to anon, authenticated using (true) with check (true);

drop policy if exists "Allow public read follow_ups" on public.follow_ups;
create policy "Allow public read follow_ups" on public.follow_ups for select to anon, authenticated using (true);
drop policy if exists "Allow public write follow_ups" on public.follow_ups;
create policy "Allow public write follow_ups" on public.follow_ups for all to anon, authenticated using (true) with check (true);
