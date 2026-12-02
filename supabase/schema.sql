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


-- ============================================================================
-- Módulo 5: Matrículas
-- (Aplicado en Supabase mediante migración module_5_enrollments)
-- ============================================================================

-- Columnas añadidas a public.student_enrollments:
--   enrollment_code (MAT-AAAA-####), cycle_id, section_id, last_change_reason

create table if not exists public.enrollment_change_history (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.student_enrollments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  change_type text not null
    check (change_type in ('creacion', 'cambio_estado', 'cambio_seccion', 'cambio_modalidad', 'actualizacion')),
  previous_status text,
  new_status text,
  previous_section_id uuid references public.academic_sections (id) on delete set null,
  new_section_id uuid references public.academic_sections (id) on delete set null,
  previous_modality text,
  new_modality text,
  reason text,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);


-- ============================================================================
-- Módulo 6: Horarios y asistencia
-- (Aplicado en Supabase mediante migración module_6_schedules_attendance)
-- ============================================================================

create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  class_schedule_id uuid references public.class_schedules (id) on delete set null,
  section_id uuid not null references public.academic_sections (id) on delete cascade,
  course_id uuid references public.academic_courses (id) on delete set null,
  teacher_id uuid references public.teachers (id) on delete set null,
  classroom_id uuid references public.classrooms (id) on delete set null,
  session_date date not null default current_date,
  start_time time,
  end_time time,
  teacher_attendance_status text not null default 'presente'
    check (teacher_attendance_status in ('presente', 'tardanza', 'falta', 'justificada', 'reemplazo')),
  teacher_late_minutes integer not null default 0 check (teacher_late_minutes >= 0),
  topic text,
  notes text,
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_attendance_records (
  id uuid primary key default gen_random_uuid(),
  attendance_session_id uuid not null references public.attendance_sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  enrollment_id uuid references public.student_enrollments (id) on delete set null,
  status text not null default 'presente'
    check (status in ('presente', 'tardanza', 'falta', 'justificada')),
  arrival_time time,
  late_minutes integer not null default 0 check (late_minutes >= 0),
  justification_reason text,
  justification_document_ref text,
  justification_status text not null default 'no_aplica'
    check (justification_status in ('no_aplica', 'pendiente', 'aprobada', 'rechazada')),
  justified_by uuid references auth.users (id) on delete set null,
  justified_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (attendance_session_id, student_id)
);


-- ============================================================================
-- Módulo 7: Aula virtual (LMS)
-- (Aplicado en Supabase mediante migraciones module_7_lms y lms_submit_security_invoker)
-- ============================================================================

create table if not exists public.lms_materials (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.academic_sections (id) on delete cascade,
  course_id uuid references public.academic_courses (id) on delete set null,
  teacher_id uuid references public.teachers (id) on delete set null,
  title text not null,
  description text,
  material_type text not null
    check (material_type in ('pdf', 'presentacion', 'video', 'enlace')),
  resource_url text not null,
  file_name text,
  week_label text,
  is_published boolean not null default true,
  published_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lms_assessments (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.academic_sections (id) on delete cascade,
  course_id uuid references public.academic_courses (id) on delete set null,
  teacher_id uuid references public.teachers (id) on delete set null,
  assessment_type text not null
    check (assessment_type in ('tarea', 'cuestionario', 'examen')),
  title text not null,
  instructions text,
  due_at timestamptz,
  max_score numeric(5,2) not null default 20 check (max_score > 0),
  time_limit_minutes integer check (time_limit_minutes is null or time_limit_minutes > 0),
  questions jsonb not null default '[]'::jsonb,
  attachment_url text,
  is_published boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lms_submissions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.lms_assessments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  submission_text text,
  attachment_url text,
  attachment_name text,
  answers jsonb not null default '[]'::jsonb,
  submission_status text not null default 'entregado'
    check (submission_status in ('entregado', 'calificado', 'devuelto')),
  score numeric(5,2) check (score is null or score >= 0),
  teacher_feedback text,
  graded_by uuid references auth.users (id) on delete set null,
  graded_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assessment_id, student_id)
);


-- ============================================================================
-- Módulo 8: Clases virtuales (Google Meet / Zoom)
-- (Aplicado en Supabase mediante migración module_8_virtual_classes)
-- ============================================================================

create table if not exists public.virtual_sessions (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.academic_sections (id) on delete cascade,
  course_id uuid references public.academic_courses (id) on delete set null,
  teacher_id uuid references public.teachers (id) on delete set null,
  class_schedule_id uuid references public.class_schedules (id) on delete set null,
  title text not null,
  topic text,
  platform text not null default 'google_meet'
    check (platform in ('google_meet', 'zoom')),
  meeting_url text not null,
  meeting_code text,
  session_date date not null default current_date,
  start_time time not null,
  end_time time not null,
  status text not null default 'programada'
    check (status in ('programada', 'en_vivo', 'realizada', 'cancelada')),
  recording_url text,
  attendance_count integer check (attendance_count is null or attendance_count >= 0),
  summary_notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table if not exists public.virtual_session_materials (
  id uuid primary key default gen_random_uuid(),
  virtual_session_id uuid not null references public.virtual_sessions (id) on delete cascade,
  lms_material_id uuid references public.lms_materials (id) on delete set null,
  title text not null,
  material_type text not null default 'pdf'
    check (material_type in ('pdf', 'presentacion', 'video', 'enlace')),
  resource_url text not null,
  file_name text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.virtual_session_logs (
  id uuid primary key default gen_random_uuid(),
  virtual_session_id uuid not null references public.virtual_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role_code text not null,
  event_type text not null default 'acceso_estudiante'
    check (event_type in ('inicio_docente', 'acceso_estudiante', 'cierre_sesion')),
  joined_at timestamptz not null default now()
);


-- ============================================================================
-- Módulo 9: Banco de preguntas y exámenes
-- (Aplicado en Supabase mediante migración module_9_question_bank_exams)
-- ============================================================================

create table if not exists public.question_bank (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academic_courses (id) on delete restrict,
  topic text not null,
  difficulty text not null default 'intermedio'
    check (difficulty in ('basico', 'intermedio', 'avanzado')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  points numeric(5,2) not null default 4 check (points > 0),
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.question_bank_solutions (
  question_id uuid primary key references public.question_bank (id) on delete cascade,
  correct_index smallint not null check (correct_index >= 0),
  explanation text,
  updated_at timestamptz not null default now()
);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  exam_type text not null default 'simulacro'
    check (exam_type in ('simulacro', 'evaluacion_programada')),
  title text not null,
  description text,
  cycle_id uuid references public.academic_cycles (id) on delete set null,
  section_id uuid references public.academic_sections (id) on delete set null,
  course_id uuid references public.academic_courses (id) on delete set null,
  time_limit_minutes integer not null default 60 check (time_limit_minutes > 0),
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  penalty_wrong numeric(5,2) not null default 0 check (penalty_wrong >= 0),
  shuffle_questions boolean not null default false,
  is_published boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exam_questions (
  exam_id uuid not null references public.exams (id) on delete cascade,
  question_id uuid not null references public.question_bank (id) on delete cascade,
  question_order integer not null default 1,
  points_override numeric(5,2) check (points_override is null or points_override > 0),
  primary key (exam_id, question_id)
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  attempt_number integer not null default 1 check (attempt_number > 0),
  answers jsonb not null default '{}'::jsonb,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  blank_count integer not null default 0,
  total_questions integer not null default 0,
  score numeric(7,2) not null default 0,
  max_possible_score numeric(7,2) not null default 0,
  percentage numeric(5,2) not null default 0,
  status text not null default 'en_progreso'
    check (status in ('en_progreso', 'calificado', 'tiempo_agotado')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ============================================================================
-- Módulo 10: Calificaciones y rendimiento
-- (Aplicado en Supabase mediante migración module_10_grades_performance)
-- ============================================================================

create table if not exists public.student_grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  section_id uuid references public.academic_sections (id) on delete set null,
  course_id uuid not null references public.academic_courses (id) on delete restrict,
  academic_period_id uuid references public.academic_periods (id) on delete set null,
  grade_type text not null
    check (grade_type in ('practica', 'examen')),
  title text not null,
  topic text,
  evaluation_date date not null default current_date,
  score numeric(5,2) not null check (score >= 0),
  max_score numeric(5,2) not null default 20 check (max_score > 0),
  weight numeric(5,2) not null default 1 check (weight > 0),
  observations text,
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (score <= max_score)
);

-- Columna añadida a public.exam_attempts: topic_breakdown jsonb


-- ============================================================================
-- Módulo 11: Caja y pagos
-- (Aplicado en Supabase mediante migración module_11_treasury_payments)
-- ============================================================================

create table if not exists public.discounts_scholarships (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  benefit_type text not null default 'descuento'
    check (benefit_type in ('descuento', 'beca')),
  discount_mode text not null default 'porcentaje'
    check (discount_mode in ('porcentaje', 'monto_fijo')),
  discount_value numeric(10,2) not null check (discount_value > 0),
  applies_to text not null default 'ambos'
    check (applies_to in ('matricula', 'pension', 'ambos')),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_charges (
  id uuid primary key default gen_random_uuid(),
  charge_code text unique,
  student_id uuid not null references public.students (id) on delete cascade,
  enrollment_id uuid references public.student_enrollments (id) on delete set null,
  cycle_id uuid references public.academic_cycles (id) on delete set null,
  concept_type text not null default 'pension'
    check (concept_type in ('matricula', 'pension', 'derecho_examen', 'otro')),
  title text not null,
  installment_number integer check (installment_number is null or installment_number > 0),
  due_date date not null,
  base_amount numeric(10,2) not null check (base_amount >= 0),
  discount_id uuid references public.discounts_scholarships (id) on delete set null,
  discount_amount numeric(10,2) not null default 0 check (discount_amount >= 0),
  net_amount numeric(10,2) generated always as (greatest(0, base_amount - discount_amount)) stored,
  paid_amount numeric(10,2) not null default 0 check (paid_amount >= 0),
  balance_amount numeric(10,2) generated always as (greatest(0, greatest(0, base_amount - discount_amount) - paid_amount)) stored,
  status text not null default 'pendiente'
    check (status in ('pendiente', 'parcial', 'pagado', 'becado', 'anulado')),
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  receipt_number text unique,
  charge_id uuid not null references public.student_charges (id) on delete restrict,
  student_id uuid not null references public.students (id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  payment_method text not null default 'efectivo'
    check (payment_method in ('efectivo', 'transferencia', 'tarjeta', 'yape_plin', 'deposito')),
  operation_reference text,
  payment_date timestamptz not null default now(),
  cash_register_box text not null default 'Caja Principal',
  operation_status text not null default 'confirmado'
    check (operation_status in ('confirmado', 'anulado')),
  notes text,
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


-- ============================================================================
-- Módulo 12: Reportes y estadísticas (Dirección)
-- (Aplicado en Supabase mediante migración module_12_executive_reports)
-- ============================================================================
-- Permiso reports.executive asignado a roles 'admin' y 'director'


-- ============================================================================
-- Portal Web Público (Intro) e Inscripción directa de estudiantes
-- (Aplicado en Supabase mediante migración public_portal_self_enrollment)
-- ============================================================================
-- Lectura pública (anon) sobre academic_areas, academic_courses, academic_cycles,
-- academic_sections (abierta/en_curso), campuses y settings públicos;
-- y preinscripción automática desde handle_new_student() y StudentPortal.


-- Plataforma de Cursos Virtuales (7 módulos):
-- Aplicado vía migración `virtual_courses_academy_modules` y `virtual_courses_security_hardening`:
-- tablas virtual_courses, virtual_course_units, virtual_course_lessons, virtual_lesson_answer_keys,
-- virtual_enrollments, virtual_payments, virtual_lesson_progress, virtual_lesson_submissions y virtual_certificates.
