-- Esquema inicial para el registro de estudiantes en Academia Vercel

create table if not exists public.students (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  document_id text,
  program text not null default 'Desarrollo Web Full Stack',
  role text not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.students enable row level security;

-- Permisos mínimos en el esquema expuesto: solo lectura y actualización de campos de perfil para autenticados
revoke all on table public.students from anon, authenticated;
grant select on table public.students to authenticated;
grant update (full_name, phone, document_id, program) on table public.students to authenticated;

-- El estudiante autenticado puede leer su propio perfil
drop policy if exists "Students can view own profile" on public.students;
create policy "Students can view own profile"
  on public.students
  for select
  to authenticated
  using ((select auth.uid()) = id);

-- El estudiante autenticado puede actualizar su propio perfil
drop policy if exists "Students can update own profile" on public.students;
create policy "Students can update own profile"
  on public.students
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Actualiza automáticamente updated_at en modificaciones
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
  before update on public.students
  for each row
  execute function public.set_updated_at();

-- Crea el registro en public.students automáticamente cuando se registra en Auth.
-- El rol siempre se fija en 'student' del lado del servidor (no desde raw_user_meta_data).
create or replace function public.handle_new_student()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.students (
    id,
    full_name,
    email,
    phone,
    document_id,
    program,
    role
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'document_id', ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'program', ''), 'Desarrollo Web Full Stack'),
    'student'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_student() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_student on auth.users;
create trigger on_auth_user_created_student
  after insert on auth.users
  for each row
  execute function public.handle_new_student();
