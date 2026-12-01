import { supabase } from "../lib/supabaseClient";

export const ATTENDANCE_STATUS_OPTIONS = [
  { value: "presente", label: "Presente" },
  { value: "tardanza", label: "Tardanza" },
  { value: "falta", label: "Falta" },
  { value: "justificada", label: "Justificada" },
];

export const TEACHER_ATTENDANCE_OPTIONS = [
  { value: "presente", label: "Presente" },
  { value: "tardanza", label: "Tardanza" },
  { value: "falta", label: "Falta" },
  { value: "justificada", label: "Justificada" },
  { value: "reemplazo", label: "Con reemplazo" },
];

export const JUSTIFICATION_STATUS_OPTIONS = [
  { value: "no_aplica", label: "No aplica" },
  { value: "pendiente", label: "Pendiente" },
  { value: "aprobada", label: "Aprobada" },
  { value: "rechazada", label: "Rechazada" },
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

export async function fetchAttendanceModuleBundle() {
  const client = ensureClient();

  const [
    schedules,
    sections,
    courses,
    teachers,
    classrooms,
    enrollments,
    sessions,
    records,
  ] = await Promise.all([
    unwrap(
      client
        .from("class_schedules")
        .select(
          "*, academic_sections(id, code, name, shift, modality, cycle_id), academic_courses(id, code, name, academic_areas(id, name, color_hex)), teachers(id, teacher_code, full_name), classrooms(id, code, name)"
        )
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true })
    ),
    unwrap(
      client
        .from("academic_sections")
        .select(
          "*, academic_cycles(id, code, name), campuses(id, code, name), classrooms(id, code, name)"
        )
        .order("name", { ascending: true })
    ),
    unwrap(
      client
        .from("academic_courses")
        .select("*, academic_areas(id, code, name, color_hex)")
        .order("name", { ascending: true })
    ),
    unwrap(
      client
        .from("teachers")
        .select("id, teacher_code, full_name, specialty, status")
        .order("full_name", { ascending: true })
    ),
    unwrap(
      client
        .from("classrooms")
        .select("*, campuses(id, code, name)")
        .order("name", { ascending: true })
    ),
    unwrap(
      client
        .from("student_enrollments")
        .select(
          "id, student_id, section_id, enrollment_code, enrollment_status, students(id, student_code, full_name, email, status)"
        )
        .in("enrollment_status", ["preinscrito", "matriculado", "en_curso"])
    ),
    unwrap(
      client
        .from("attendance_sessions")
        .select(
          "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), teachers(id, teacher_code, full_name), classrooms(id, code, name)"
        )
        .order("session_date", { ascending: false })
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("student_attendance_records")
        .select(
          "*, students(id, student_code, full_name, email), attendance_sessions(id, session_date, section_id, course_id, teacher_id, start_time, end_time, academic_sections(id, code, name), academic_courses(id, code, name), teachers(id, teacher_code, full_name))"
        )
        .order("created_at", { ascending: false })
    ),
  ]);

  return {
    schedules,
    sections,
    courses,
    teachers,
    classrooms,
    enrollments,
    sessions,
    records,
  };
}

export async function fetchStudentOwnAttendance(studentId) {
  const client = ensureClient();
  return unwrap(
    client
      .from("student_attendance_records")
      .select(
        "*, attendance_sessions(id, session_date, start_time, end_time, topic, academic_sections(name), academic_courses(name), teachers(full_name))"
      )
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
  );
}

export async function saveAttendanceSession(payload, userId) {
  const client = ensureClient();
  const row = {
    class_schedule_id: payload.class_schedule_id || null,
    section_id: payload.section_id,
    course_id: payload.course_id || null,
    teacher_id: payload.teacher_id || null,
    classroom_id: payload.classroom_id || null,
    session_date: payload.session_date,
    start_time: payload.start_time || null,
    end_time: payload.end_time || null,
    teacher_attendance_status: payload.teacher_attendance_status || "presente",
    teacher_late_minutes:
      payload.teacher_attendance_status === "tardanza"
        ? Number(payload.teacher_late_minutes) || 0
        : 0,
    topic: payload.topic?.trim() || null,
    notes: payload.notes?.trim() || null,
    recorded_by: userId || null,
  };

  if (payload.id) {
    return unwrap(
      client
        .from("attendance_sessions")
        .update(row)
        .eq("id", payload.id)
        .select(
          "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), teachers(id, teacher_code, full_name), classrooms(id, code, name)"
        )
        .single()
    );
  }

  return unwrap(
    client
      .from("attendance_sessions")
      .insert(row)
      .select(
        "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), teachers(id, teacher_code, full_name), classrooms(id, code, name)"
      )
      .single()
  );
}

export async function deleteAttendanceSession(sessionId) {
  const client = ensureClient();
  return unwrap(
    client.from("attendance_sessions").delete().eq("id", sessionId)
  );
}

export async function saveRollCallBatch(sessionId, entries, userId) {
  const client = ensureClient();
  if (!entries || entries.length === 0) return [];

  const rows = entries.map((entry) => {
    const isLate = entry.status === "tardanza";
    const isJustified = entry.status === "justificada";
    return {
      attendance_session_id: sessionId,
      student_id: entry.student_id,
      enrollment_id: entry.enrollment_id || null,
      status: entry.status,
      arrival_time: isLate && entry.arrival_time ? entry.arrival_time : null,
      late_minutes: isLate ? Number(entry.late_minutes) || 0 : 0,
      justification_reason: entry.justification_reason?.trim() || null,
      justification_document_ref:
        entry.justification_document_ref?.trim() || null,
      justification_status: isJustified
        ? "aprobada"
        : entry.justification_status || "no_aplica",
      justified_by: isJustified ? userId || null : null,
      justified_at: isJustified ? new Date().toISOString() : null,
      notes: entry.notes?.trim() || null,
    };
  });

  return unwrap(
    client
      .from("student_attendance_records")
      .upsert(rows, { onConflict: "attendance_session_id,student_id" })
      .select()
  );
}

export async function saveJustificationDecision(
  recordId,
  { justification_status, justification_reason, justification_document_ref, justifiedBy }
) {
  const client = ensureClient();
  const patch = {
    justification_status,
    justification_reason: justification_reason?.trim() || null,
    justification_document_ref: justification_document_ref?.trim() || null,
    justified_by: justifiedBy || null,
    justified_at: new Date().toISOString(),
  };

  if (justification_status === "aprobada") {
    patch.status = "justificada";
  }

  return unwrap(
    client
      .from("student_attendance_records")
      .update(patch)
      .eq("id", recordId)
      .select()
      .single()
  );
}

export async function assignClassroomToSchedule(scheduleId, classroomId) {
  const client = ensureClient();
  return unwrap(
    client
      .from("class_schedules")
      .update({
        classroom_id: classroomId || null,
        modality: classroomId ? "presencial" : "virtual",
      })
      .eq("id", scheduleId)
      .select()
      .single()
  );
}

// ============================================================================
// Agregadores de reportes (por estudiante, docente y sección)
// ============================================================================

export function buildStudentAttendanceReport(records) {
  const map = new Map();
  for (const r of records || []) {
    const id = r.student_id;
    if (!map.has(id)) {
      map.set(id, {
        student_id: id,
        student_code: r.students?.student_code || "—",
        full_name: r.students?.full_name || "Estudiante",
        email: r.students?.email || "",
        total: 0,
        presentes: 0,
        tardanzas: 0,
        faltas: 0,
        justificadas: 0,
        totalLateMinutes: 0,
      });
    }
    const row = map.get(id);
    row.total += 1;
    if (r.status === "presente") row.presentes += 1;
    if (r.status === "tardanza") {
      row.tardanzas += 1;
      row.totalLateMinutes += Number(r.late_minutes) || 0;
    }
    if (r.status === "falta") row.faltas += 1;
    if (r.status === "justificada") row.justificadas += 1;
  }

  return Array.from(map.values()).map((row) => ({
    ...row,
    attendancePercent:
      row.total > 0
        ? Math.round(
            ((row.presentes + row.tardanzas + row.justificadas) / row.total) *
              100
          )
        : 0,
  }));
}

export function buildTeacherAttendanceReport(sessions) {
  const map = new Map();
  for (const s of sessions || []) {
    if (!s.teacher_id) continue;
    const id = s.teacher_id;
    if (!map.has(id)) {
      map.set(id, {
        teacher_id: id,
        teacher_code: s.teachers?.teacher_code || "—",
        full_name: s.teachers?.full_name || "Docente",
        total: 0,
        presentes: 0,
        tardanzas: 0,
        faltas: 0,
        justificadas: 0,
        reemplazos: 0,
        totalLateMinutes: 0,
      });
    }
    const row = map.get(id);
    row.total += 1;
    if (s.teacher_attendance_status === "presente") row.presentes += 1;
    if (s.teacher_attendance_status === "tardanza") {
      row.tardanzas += 1;
      row.totalLateMinutes += Number(s.teacher_late_minutes) || 0;
    }
    if (s.teacher_attendance_status === "falta") row.faltas += 1;
    if (s.teacher_attendance_status === "justificada") row.justificadas += 1;
    if (s.teacher_attendance_status === "reemplazo") row.reemplazos += 1;
  }

  return Array.from(map.values()).map((row) => ({
    ...row,
    compliancePercent:
      row.total > 0
        ? Math.round(
            ((row.presentes + row.tardanzas + row.reemplazos) / row.total) * 100
          )
        : 0,
  }));
}

export function buildSectionAttendanceReport(sessions, records) {
  const map = new Map();

  for (const s of sessions || []) {
    if (!map.has(s.section_id)) {
      map.set(s.section_id, {
        section_id: s.section_id,
        section_code: s.academic_sections?.code || "—",
        section_name: s.academic_sections?.name || "Sección",
        shift: s.academic_sections?.shift || "",
        sessionsCount: 0,
        totalMarks: 0,
        presentes: 0,
        tardanzas: 0,
        faltas: 0,
        justificadas: 0,
      });
    }
    map.get(s.section_id).sessionsCount += 1;
  }

  for (const r of records || []) {
    const secId = r.attendance_sessions?.section_id;
    if (!secId || !map.has(secId)) continue;
    const row = map.get(secId);
    row.totalMarks += 1;
    if (r.status === "presente") row.presentes += 1;
    if (r.status === "tardanza") row.tardanzas += 1;
    if (r.status === "falta") row.faltas += 1;
    if (r.status === "justificada") row.justificadas += 1;
  }

  return Array.from(map.values()).map((row) => ({
    ...row,
    attendancePercent:
      row.totalMarks > 0
        ? Math.round(
            ((row.presentes + row.tardanzas + row.justificadas) /
              row.totalMarks) *
              100
          )
        : 0,
  }));
}
