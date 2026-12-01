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


-- ============================================================================
-- Módulo 2: Gestión de estudiantes
-- (Aplicado en Supabase mediante migración module_2_student_management)
-- ============================================================================

-- Columnas añadidas a public.students:
--   student_code, document_type, birth_date, gender, address, city,
--   emergency_contact_name, emergency_contact_phone, campus_id,
--   status ('activo' | 'retirado' | 'egresado'), admission_date,
--   status_notes, status_updated_at

create table if not exists public.student_guardians (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  full_name text not null,
  relationship text not null,
  document_type text not null default 'CC',
  document_id text,
  phone text not null,
  email text,
  address text,
  occupation text,
  is_primary boolean not null default true,
  is_financial_responsible boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_academic_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  academic_period_id uuid references public.academic_periods (id) on delete set null,
  period_label text not null,
  subject_code text,
  subject_name text not null,
  credits integer not null default 3 check (credits >= 0),
  final_grade numeric(4,2),
  attendance_percent numeric(5,2),
  result_status text not null default 'en_curso'
    check (result_status in ('en_curso', 'aprobado', 'reprobado', 'homologado', 'retirado')),
  observations text,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  academic_period_id uuid references public.academic_periods (id) on delete set null,
  campus_id uuid references public.campuses (id) on delete set null,
  program text not null,
  modality text not null default 'presencial'
    check (modality in ('presencial', 'virtual', 'hibrida')),
  schedule_shift text not null default 'diurna'
    check (schedule_shift in ('diurna', 'nocturna', 'fin_de_semana')),
  enrollment_date date not null default current_date,
  enrollment_status text not null default 'matriculado'
    check (enrollment_status in ('preinscrito', 'matriculado', 'en_curso', 'completado', 'retirado', 'anulado')),
  tuition_status text not null default 'pendiente'
    check (tuition_status in ('pendiente', 'pagado', 'becado', 'en_mora')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_status_history (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  previous_status text,
  new_status text not null check (new_status in ('activo', 'retirado', 'egresado')),
  reason text,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);


-- ============================================================================
-- Módulo 3: Gestión de docentes
-- (Aplicado en Supabase mediante migración module_3_teacher_management)
-- ============================================================================

create table if not exists public.teachers (
  id uuid primary key references auth.users (id) on delete cascade,
  teacher_code text unique,
  full_name text not null,
  email text not null unique,
  document_type text not null default 'CC',
  document_id text,
  phone text,
  specialty text not null default 'General',
  academic_degree text,
  subjects text[] not null default '{}',
  contract_type text not null default 'tiempo_completo'
    check (contract_type in ('tiempo_completo', 'medio_tiempo', 'hora_catedra')),
  max_weekly_hours numeric(5,2) not null default 20 check (max_weekly_hours > 0),
  campus_id uuid references public.campuses (id) on delete set null,
  hire_date date not null default current_date,
  status text not null default 'activo'
    check (status in ('activo', 'licencia', 'inactivo')),
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teacher_courses (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  academic_period_id uuid references public.academic_periods (id) on delete set null,
  campus_id uuid references public.campuses (id) on delete set null,
  course_code text not null,
  course_name text not null,
  subject_area text,
  group_code text not null default 'G1',
  weekly_hours numeric(4,2) not null default 4 check (weekly_hours > 0),
  modality text not null default 'presencial'
    check (modality in ('presencial', 'virtual', 'hibrida')),
  course_status text not null default 'activo'
    check (course_status in ('programado', 'activo', 'finalizado', 'cancelado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teacher_schedules (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  teacher_course_id uuid not null references public.teacher_courses (id) on delete cascade,
  classroom_id uuid references public.classrooms (id) on delete set null,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table if not exists public.teacher_class_sessions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  teacher_course_id uuid references public.teacher_courses (id) on delete set null,
  classroom_id uuid references public.classrooms (id) on delete set null,
  session_date date not null default current_date,
  start_time time not null,
  end_time time not null,
  duration_hours numeric(5,2) generated always as (
    round((extract(epoch from (end_time - start_time)) / 3600.0)::numeric, 2)
  ) stored,
  topic text not null,
  attendance_count integer check (attendance_count is null or attendance_count >= 0),
  delivery_mode text not null default 'presencial'
    check (delivery_mode in ('presencial', 'virtual', 'hibrida')),
  session_status text not null default 'dictada'
    check (session_status in ('dictada', 'reprogramada', 'cancelada')),
  observations text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);


-- ============================================================================
-- Módulo 4: Gestión académica (núcleo)
-- (Aplicado en Supabase mediante migración module_4_academic_management)
-- ============================================================================

create table if not exists public.academic_areas (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  description text,
  color_hex text not null default '#3b82f6',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_courses (
  id uuid primary key default gen_random_uuid(),
  area_id uuid not null references public.academic_areas (id) on delete restrict,
  code text not null unique,
  name text not null,
  weekly_hours numeric(4,2) not null default 4 check (weekly_hours > 0),
  credits integer not null default 3 check (credits >= 0),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_cycles (
  id uuid primary key default gen_random_uuid(),
  academic_period_id uuid references public.academic_periods (id) on delete set null,
  code text not null unique,
  name text not null,
  cycle_type text not null default 'semestral'
    check (cycle_type in ('anual', 'semestral', 'intensivo', 'verano', 'repaso')),
  start_date date not null,
  end_date date not null,
  status text not null default 'planificado'
    check (status in ('planificado', 'en_curso', 'finalizado')),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists public.academic_sections (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.academic_cycles (id) on delete cascade,
  campus_id uuid references public.campuses (id) on delete set null,
  classroom_id uuid references public.classrooms (id) on delete set null,
  code text not null,
  name text not null,
  shift text not null default 'mañana'
    check (shift in ('mañana', 'tarde', 'noche')),
  modality text not null default 'presencial'
    check (modality in ('presencial', 'virtual')),
  max_capacity integer not null default 35 check (max_capacity > 0),
  status text not null default 'abierta'
    check (status in ('abierta', 'en_curso', 'cerrada')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cycle_id, code)
);

create table if not exists public.class_schedules (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.academic_sections (id) on delete cascade,
  course_id uuid not null references public.academic_courses (id) on delete restrict,
  teacher_id uuid references public.teachers (id) on delete set null,
  classroom_id uuid references public.classrooms (id) on delete set null,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time time not null,
  end_time time not null,
  modality text not null default 'presencial'
    check (modality in ('presencial', 'virtual')),
  meeting_link text,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
