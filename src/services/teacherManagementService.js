import { supabase } from "../lib/supabaseClient";
import { createEphemeralAuthClient } from "./authService";
import { mapSupabaseAuthError } from "./studentAuth";
import { DOCUMENT_TYPE_OPTIONS } from "./studentManagementService";

export { DOCUMENT_TYPE_OPTIONS };

export const TEACHER_STATUS_OPTIONS = [
  { value: "activo", label: "Activo" },
  { value: "licencia", label: "En licencia" },
  { value: "inactivo", label: "Inactivo" },
];

export const CONTRACT_TYPE_OPTIONS = [
  { value: "tiempo_completo", label: "Tiempo completo" },
  { value: "medio_tiempo", label: "Medio tiempo" },
  { value: "hora_catedra", label: "Hora cátedra" },
];

export const COURSE_STATUS_OPTIONS = [
  { value: "programado", label: "Programado" },
  { value: "activo", label: "Activo" },
  { value: "finalizado", label: "Finalizado" },
  { value: "cancelado", label: "Cancelado" },
];

export const SESSION_STATUS_OPTIONS = [
  { value: "dictada", label: "Dictada" },
  { value: "reprogramada", label: "Reprogramada" },
  { value: "cancelada", label: "Cancelada" },
];

export const DAYS_OF_WEEK = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
];

export const SPECIALTY_SUGGESTIONS = [
  "Desarrollo Web Frontend (React / Next.js)",
  "Backend & Bases de Datos (Node.js / Supabase)",
  "Arquitectura Cloud & DevOps",
  "Diseño UI/UX",
  "Ciencia de Datos e IA",
  "Fundamentos de Programación",
];

function ensureClient() {
  if (!supabase) {
    throw new Error("Supabase no está configurado.");
  }
  return supabase;
}

async function unwrap(queryPromise) {
  const { data, error } = await queryPromise;
  if (error) {
    throw new Error(error.message || "Error al consultar Supabase.");
  }
  return data;
}

export function parseSubjectsInput(raw) {
  if (Array.isArray(raw)) return raw;
  return String(raw || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function computeBlockDurationHours(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const diffMinutes = eh * 60 + em - (sh * 60 + sm);
  return diffMinutes > 0 ? Number((diffMinutes / 60).toFixed(2)) : 0;
}

export function computeWorkloadSummary(teacher, courses, schedules, sessions) {
  const activeCourses = (courses || []).filter((c) =>
    ["programado", "activo"].includes(c.course_status)
  );
  const assignedCourseHours = activeCourses.reduce(
    (sum, c) => sum + (Number(c.weekly_hours) || 0),
    0
  );

  const scheduledBlockHours = (schedules || [])
    .filter((s) => s.is_active)
    .reduce(
      (sum, s) => sum + computeBlockDurationHours(s.start_time, s.end_time),
      0
    );

  const maxWeeklyHours = Number(teacher?.max_weekly_hours) || 20;
  const utilizationPercent =
    maxWeeklyHours > 0
      ? Math.round((assignedCourseHours / maxWeeklyHours) * 100)
      : 0;

  const taughtSessions = (sessions || []).filter(
    (s) => s.session_status === "dictada"
  );
  const totalTaughtHours = taughtSessions.reduce(
    (sum, s) => sum + (Number(s.duration_hours) || 0),
    0
  );

  return {
    activeCoursesCount: activeCourses.length,
    assignedCourseHours: Number(assignedCourseHours.toFixed(2)),
    scheduledBlockHours: Number(scheduledBlockHours.toFixed(2)),
    maxWeeklyHours,
    utilizationPercent,
    isOverloaded: assignedCourseHours > maxWeeklyHours,
    taughtSessionsCount: taughtSessions.length,
    totalTaughtHours: Number(totalTaughtHours.toFixed(2)),
  };
}

export async function fetchTeachersDirectory() {
  const client = ensureClient();
  return unwrap(
    client
      .from("teachers")
      .select(
        "*, campuses(id, code, name), teacher_courses(id, weekly_hours, course_status)"
      )
      .order("created_at", { ascending: false })
  );
}

export async function fetchTeacherFullProfile(teacherId) {
  const client = ensureClient();

  const [teacher, courses, schedules, sessions] = await Promise.all([
    unwrap(
      client
        .from("teachers")
        .select("*, campuses(id, code, name)")
        .eq("id", teacherId)
        .maybeSingle()
    ),
    unwrap(
      client
        .from("teacher_courses")
        .select("*, academic_periods(id, code, name), campuses(id, code, name)")
        .eq("teacher_id", teacherId)
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("teacher_schedules")
        .select(
          "*, teacher_courses(id, course_code, course_name, group_code), classrooms(id, code, name, campuses(name))"
        )
        .eq("teacher_id", teacherId)
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true })
    ),
    unwrap(
      client
        .from("teacher_class_sessions")
        .select(
          "*, teacher_courses(id, course_code, course_name, group_code), classrooms(id, code, name)"
        )
        .eq("teacher_id", teacherId)
        .order("session_date", { ascending: false })
        .order("start_time", { ascending: false })
    ),
  ]);

  return { teacher, courses, schedules, sessions };
}

export async function registerTeacherFromModule(payload) {
  const client = ensureClient();
  const ephemeral = createEphemeralAuthClient();
  const normalizedEmail = payload.email.trim().toLowerCase();

  const { data, error } = await ephemeral.auth.signUp({
    email: normalizedEmail,
    password: payload.password,
    options: {
      data: {
        full_name: payload.full_name.trim(),
        phone: payload.phone?.trim() || null,
        document_id: payload.document_id?.trim() || null,
      },
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }

  if (
    data?.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    throw new Error("Ya existe un usuario registrado con ese correo.");
  }

  const teacherId = data?.user?.id;
  if (!teacherId) {
    throw new Error("No se pudo obtener el identificador del profesor.");
  }

  // Promover rol a 'teacher' en user_profiles activa el trigger que inserta en public.teachers
  await unwrap(
    client
      .from("user_profiles")
      .update({
        full_name: payload.full_name.trim(),
        phone: payload.phone?.trim() || null,
        document_id: payload.document_id?.trim() || null,
        role_code: "teacher",
        campus_id: payload.campus_id || null,
        status: payload.status === "activo" ? "active" : "inactive",
      })
      .eq("id", teacherId)
  );

  const teacherPatch = {
    full_name: payload.full_name.trim(),
    document_type: payload.document_type || "CC",
    document_id: payload.document_id?.trim() || null,
    phone: payload.phone?.trim() || null,
    specialty: payload.specialty.trim() || "General",
    academic_degree: payload.academic_degree?.trim() || null,
    subjects: parseSubjectsInput(payload.subjects),
    contract_type: payload.contract_type || "tiempo_completo",
    max_weekly_hours: Number(payload.max_weekly_hours) || 20,
    campus_id: payload.campus_id || null,
    hire_date: payload.hire_date || new Date().toISOString().slice(0, 10),
    status: payload.status || "activo",
    bio: payload.bio?.trim() || null,
  };

  const savedTeacher = await unwrap(
    client
      .from("teachers")
      .update(teacherPatch)
      .eq("id", teacherId)
      .select("*, campuses(id, code, name)")
      .single()
  );

  return {
    teacher: savedTeacher,
    needsEmailConfirmation: !data.session,
  };
}

export async function updateTeacherProfile(teacherId, payload) {
  const client = ensureClient();
  const patch = {
    full_name: payload.full_name.trim(),
    document_type: payload.document_type || "CC",
    document_id: payload.document_id?.trim() || null,
    phone: payload.phone?.trim() || null,
    specialty: payload.specialty.trim() || "General",
    academic_degree: payload.academic_degree?.trim() || null,
    subjects: parseSubjectsInput(payload.subjects),
    contract_type: payload.contract_type || "tiempo_completo",
    max_weekly_hours: Number(payload.max_weekly_hours) || 20,
    campus_id: payload.campus_id || null,
    hire_date: payload.hire_date || undefined,
    status: payload.status || "activo",
    bio: payload.bio?.trim() || null,
  };

  const updated = await unwrap(
    client
      .from("teachers")
      .update(patch)
      .eq("id", teacherId)
      .select("*, campuses(id, code, name)")
      .single()
  );

  await unwrap(
    client
      .from("user_profiles")
      .update({
        full_name: patch.full_name,
        phone: patch.phone,
        document_id: patch.document_id,
        campus_id: patch.campus_id,
      })
      .eq("id", teacherId)
  );

  return updated;
}

// Cursos asignados
export async function saveTeacherCourse(teacherId, course) {
  const client = ensureClient();
  const payload = {
    teacher_id: teacherId,
    academic_period_id: course.academic_period_id || null,
    campus_id: course.campus_id || null,
    course_code: course.course_code.trim().toUpperCase(),
    course_name: course.course_name.trim(),
    subject_area: course.subject_area?.trim() || null,
    group_code: course.group_code?.trim().toUpperCase() || "G1",
    weekly_hours: Number(course.weekly_hours),
    modality: course.modality || "presencial",
    course_status: course.course_status || "activo",
    notes: course.notes?.trim() || null,
  };

  if (course.id) {
    return unwrap(
      client
        .from("teacher_courses")
        .update(payload)
        .eq("id", course.id)
        .select("*, academic_periods(id, code, name), campuses(id, code, name)")
        .single()
    );
  }

  return unwrap(
    client
      .from("teacher_courses")
      .insert(payload)
      .select("*, academic_periods(id, code, name), campuses(id, code, name)")
      .single()
  );
}

export async function deleteTeacherCourse(courseId) {
  const client = ensureClient();
  return unwrap(client.from("teacher_courses").delete().eq("id", courseId));
}

// Horarios de enseñanza
export async function saveTeacherSchedule(teacherId, schedule) {
  const client = ensureClient();
  const payload = {
    teacher_id: teacherId,
    teacher_course_id: schedule.teacher_course_id,
    classroom_id: schedule.classroom_id || null,
    day_of_week: Number(schedule.day_of_week),
    start_time: schedule.start_time,
    end_time: schedule.end_time,
    is_active: Boolean(schedule.is_active),
    notes: schedule.notes?.trim() || null,
  };

  if (schedule.id) {
    return unwrap(
      client
        .from("teacher_schedules")
        .update(payload)
        .eq("id", schedule.id)
        .select(
          "*, teacher_courses(id, course_code, course_name, group_code), classrooms(id, code, name, campuses(name))"
        )
        .single()
    );
  }

  return unwrap(
    client
      .from("teacher_schedules")
      .insert(payload)
      .select(
        "*, teacher_courses(id, course_code, course_name, group_code), classrooms(id, code, name, campuses(name))"
      )
      .single()
  );
}

export async function deleteTeacherSchedule(scheduleId) {
  const client = ensureClient();
  return unwrap(client.from("teacher_schedules").delete().eq("id", scheduleId));
}

// Historial de clases dictadas
export async function saveTeacherClassSession(teacherId, session) {
  const client = ensureClient();
  const payload = {
    teacher_id: teacherId,
    teacher_course_id: session.teacher_course_id || null,
    classroom_id: session.classroom_id || null,
    session_date: session.session_date,
    start_time: session.start_time,
    end_time: session.end_time,
    topic: session.topic.trim(),
    attendance_count:
      session.attendance_count === "" || session.attendance_count === null
        ? null
        : Number(session.attendance_count),
    delivery_mode: session.delivery_mode || "presencial",
    session_status: session.session_status || "dictada",
    recording_url: session.recording_url?.trim() || null,
    resources: Array.isArray(session.resources) ? session.resources : [],
    observations: session.observations?.trim() || null,
  };

  if (session.id) {
    return unwrap(
      client
        .from("teacher_class_sessions")
        .update(payload)
        .eq("id", session.id)
        .select(
          "*, teacher_courses(id, course_code, course_name, group_code), classrooms(id, code, name)"
        )
        .single()
    );
  }

  return unwrap(
    client
      .from("teacher_class_sessions")
      .insert(payload)
      .select(
        "*, teacher_courses(id, course_code, course_name, group_code), classrooms(id, code, name)"
      )
      .single()
  );
}

export async function deleteTeacherClassSession(sessionId) {
  const client = ensureClient();
  return unwrap(
    client.from("teacher_class_sessions").delete().eq("id", sessionId)
  );
}
