import { supabase } from "../lib/supabaseClient";

export const PLATFORM_OPTIONS = [
  { value: "google_meet", label: "Google Meet" },
  { value: "zoom", label: "Zoom" },
];

export const VIRTUAL_STATUS_OPTIONS = [
  { value: "programada", label: "Programada" },
  { value: "en_vivo", label: "En vivo" },
  { value: "realizada", label: "Realizada" },
  { value: "cancelada", label: "Cancelada" },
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

export function isValidMeetingUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function fetchVirtualClassesBundle() {
  const client = ensureClient();

  const [sessions, sections, courses, teachers, schedules, lmsMaterials] =
    await Promise.all([
      unwrap(
        client
          .from("virtual_sessions")
          .select(
            "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), teachers(id, teacher_code, full_name), virtual_session_materials(*), virtual_session_logs(id, user_id, role_code, event_type, joined_at)"
          )
          .order("session_date", { ascending: false })
          .order("start_time", { ascending: true })
      ),
      unwrap(
        client
          .from("academic_sections")
          .select("id, code, name, shift, modality")
          .order("name", { ascending: true })
      ),
      unwrap(
        client
          .from("academic_courses")
          .select("id, code, name")
          .order("name", { ascending: true })
      ),
      unwrap(
        client
          .from("teachers")
          .select("id, teacher_code, full_name")
          .order("full_name", { ascending: true })
      ),
      unwrap(
        client
          .from("class_schedules")
          .select(
            "id, section_id, course_id, teacher_id, day_of_week, start_time, end_time, modality, meeting_link, academic_sections(name), academic_courses(name)"
          )
          .order("day_of_week", { ascending: true })
      ),
      unwrap(
        client
          .from("lms_materials")
          .select("id, title, material_type, resource_url, file_name, section_id")
          .order("created_at", { ascending: false })
      ),
    ]);

  return {
    sessions,
    sections,
    courses,
    teachers,
    schedules,
    lmsMaterials,
  };
}

export async function fetchStudentVirtualSessions(studentId) {
  const client = ensureClient();

  const [enrollments, sessions] = await Promise.all([
    unwrap(
      client
        .from("student_enrollments")
        .select("section_id")
        .eq("student_id", studentId)
        .in("enrollment_status", ["preinscrito", "matriculado", "en_curso"])
    ),
    unwrap(
      client
        .from("virtual_sessions")
        .select(
          "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), teachers(id, full_name), virtual_session_materials(*)"
        )
        .neq("status", "cancelada")
        .order("session_date", { ascending: false })
        .order("start_time", { ascending: true })
    ),
  ]);

  const sectionIds = enrollments.map((e) => e.section_id).filter(Boolean);
  return sectionIds.length > 0
    ? sessions.filter((s) => sectionIds.includes(s.section_id))
    : sessions;
}

export async function saveVirtualSession(payload, userId) {
  const client = ensureClient();
  const row = {
    section_id: payload.section_id,
    course_id: payload.course_id || null,
    teacher_id: payload.teacher_id || null,
    class_schedule_id: payload.class_schedule_id || null,
    title: payload.title.trim(),
    topic: payload.topic?.trim() || null,
    platform: payload.platform,
    meeting_url: payload.meeting_url.trim(),
    meeting_code: payload.meeting_code?.trim() || null,
    session_date: payload.session_date,
    start_time: payload.start_time,
    end_time: payload.end_time,
    status: payload.status || "programada",
    recording_url: payload.recording_url?.trim() || null,
    attendance_count:
      payload.attendance_count === "" || payload.attendance_count === null
        ? null
        : Number(payload.attendance_count),
    summary_notes: payload.summary_notes?.trim() || null,
    created_by: userId || null,
  };

  if (payload.id) {
    return unwrap(
      client
        .from("virtual_sessions")
        .update(row)
        .eq("id", payload.id)
        .select()
        .single()
    );
  }

  return unwrap(client.from("virtual_sessions").insert(row).select().single());
}

export async function deleteVirtualSession(sessionId) {
  const client = ensureClient();
  return unwrap(client.from("virtual_sessions").delete().eq("id", sessionId));
}

export async function updateVirtualSessionStatus(sessionId, patch) {
  const client = ensureClient();
  return unwrap(
    client
      .from("virtual_sessions")
      .update(patch)
      .eq("id", sessionId)
      .select()
      .single()
  );
}

export async function addVirtualSessionMaterial(
  virtualSessionId,
  payload,
  userId
) {
  const client = ensureClient();
  return unwrap(
    client
      .from("virtual_session_materials")
      .insert({
        virtual_session_id: virtualSessionId,
        lms_material_id: payload.lms_material_id || null,
        title: payload.title.trim(),
        material_type: payload.material_type || "pdf",
        resource_url: payload.resource_url.trim(),
        file_name: payload.file_name?.trim() || null,
        created_by: userId || null,
      })
      .select()
      .single()
  );
}

export async function deleteVirtualSessionMaterial(materialId) {
  const client = ensureClient();
  return unwrap(
    client.from("virtual_session_materials").delete().eq("id", materialId)
  );
}

export async function recordVirtualSessionAccess(
  virtualSessionId,
  userId,
  roleCode,
  eventType = "acceso_estudiante"
) {
  const client = ensureClient();
  return unwrap(
    client.from("virtual_session_logs").insert({
      virtual_session_id: virtualSessionId,
      user_id: userId,
      role_code: roleCode,
      event_type: eventType,
    })
  );
}


/**
 * Obtiene el historial completo de clases anteriores ya dictadas visibles para el estudiante
 * (tanto sesiones virtuales finalizadas como sesiones registradas por docentes).
 */
export async function fetchStudentTaughtClasses(studentId) {
  const client = ensureClient();

  const [enrollments, virtualSessions, teacherSessions] = await Promise.all([
    unwrap(
      client
        .from("student_enrollments")
        .select("section_id")
        .eq("student_id", studentId)
        .in("enrollment_status", ["preinscrito", "matriculado", "en_curso"])
    ),
    unwrap(
      client
        .from("virtual_sessions")
        .select(
          "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), virtual_session_materials(*)"
        )
        .eq("status", "realizada")
        .order("session_date", { ascending: false })
        .order("start_time", { ascending: false })
    ),
    unwrap(
      client
        .from("teacher_class_sessions")
        .select(
          "*, teacher_courses(id, course_code, course_name, group_code), classrooms(id, code, name)"
        )
        .eq("session_status", "dictada")
        .order("session_date", { ascending: false })
        .order("start_time", { ascending: false })
    ).catch(() => []),
  ]);

  const sectionIds = enrollments.map((e) => e.section_id).filter(Boolean);
  const filteredVirtual =
    sectionIds.length > 0
      ? virtualSessions.filter((s) => sectionIds.includes(s.section_id))
      : virtualSessions;

  return {
    pastVirtualSessions: filteredVirtual,
    teacherTaughtSessions: teacherSessions || [],
  };
}
