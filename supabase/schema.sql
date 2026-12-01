-- Esquema completo de Academia Vercel (Registro de estudiantes + Módulo 1: Administración general)
-- Ya aplicado en Supabase mediante migraciones:
--   1. create_students_table
--   2. module_1_general_administration

create schema if not exists private;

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

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  module text not null,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission_id uuid not null references public.permissions (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);

create index if not exists role_permissions_permission_id_idx
  on public.role_permissions (permission_id);

create table if not exists public.campuses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  city text not null,
  address text not null,
  phone text,
  email text,
  manager_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete cascade,
  code text not null,
  name text not null,
  floor text,
  capacity integer not null check (capacity > 0),
  room_type text not null default 'presencial'
    check (room_type in ('presencial', 'laboratorio', 'auditorio', 'virtual')),
  resources text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campus_id, code)
);

create index if not exists classrooms_campus_id_idx
  on public.classrooms (campus_id);

create table if not exists public.academic_periods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  start_date date not null,
  end_date date not null,
  enrollment_start date,
  enrollment_end date,
  status text not null default 'planned'
    check (status in ('planned', 'active', 'closed')),
  is_current boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create unique index if not exists academic_periods_single_current_idx
  on public.academic_periods (is_current)
  where is_current = true;

create table if not exists public.system_settings (
  key text primary key,
  category text not null default 'general'
    check (category in ('general', 'academico', 'admisiones', 'notificaciones')),
  label text not null,
  value text not null default '',
  value_type text not null default 'text'
    check (value_type in ('text', 'number', 'boolean', 'email')),
  description text,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists system_settings_updated_by_idx
  on public.system_settings (updated_by);

create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  phone text,
  document_id text,
  program text,
  role_code text not null default 'student' references public.roles (code) on update cascade,
  campus_id uuid references public.campuses (id) on delete set null,
  status text not null default 'active'
    check (status in ('active', 'inactive', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_profiles_role_code_idx
  on public.user_profiles (role_code);
create index if not exists user_profiles_campus_id_idx
  on public.user_profiles (campus_id);
