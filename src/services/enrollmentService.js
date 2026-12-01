import { supabase } from "../lib/supabaseClient";
import {
  ENROLLMENT_STATUS_OPTIONS,
  TUITION_STATUS_OPTIONS,
} from "./studentManagementService";

export { ENROLLMENT_STATUS_OPTIONS, TUITION_STATUS_OPTIONS };

export const CHANGE_TYPE_LABELS = {
  creacion: "Inscripción inicial",
  cambio_estado: "Cambio de estado",
  cambio_seccion: "Cambio de sección",
  cambio_modalidad: "Cambio de modalidad",
  actualizacion: "Actualización",
};

const ENROLLMENT_SELECT =
  "*, students(id, student_code, full_name, email, status), academic_cycles(id, code, name, academic_period_id), academic_sections(id, code, name, shift, modality, max_capacity), campuses(id, code, name)";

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

function mapShiftToScheduleShift(shift) {
  if (shift === "noche") return "nocturna";
  return "diurna";
}

export function computeSectionOccupancy(enrollments) {
  const counts = {};
  for (const item of enrollments || []) {
    if (!item.section_id) continue;
    if (["retirado", "anulado"].includes(item.enrollment_status)) continue;
    counts[item.section_id] = (counts[item.section_id] || 0) + 1;
  }
  return counts;
}

export async function fetchEnrollmentsModuleBundle() {
  const client = ensureClient();

  const [enrollments, history, students, cycles, sections, campuses] =
    await Promise.all([
      unwrap(
        client
          .from("student_enrollments")
          .select(ENROLLMENT_SELECT)
          .order("created_at", { ascending: false })
      ),
      unwrap(
        client
          .from("enrollment_change_history")
          .select(
            "*, students(id, student_code, full_name), student_enrollments(id, enrollment_code), previous_section:academic_sections!enrollment_change_history_previous_section_id_fkey(id, code, name), new_section:academic_sections!enrollment_change_history_new_section_id_fkey(id, code, name)"
          )
          .order("changed_at", { ascending: false })
          .limit(200)
      ),
      unwrap(
        client
          .from("students")
          .select("id, student_code, full_name, email, program, campus_id, status")
          .order("full_name", { ascending: true })
      ),
      unwrap(
        client
          .from("academic_cycles")
          .select("*, academic_periods(id, code, name)")
          .order("start_date", { ascending: false })
      ),
      unwrap(
        client
          .from("academic_sections")
          .select("*, academic_cycles(id, code, name), campuses(id, code, name)")
          .order("name", { ascending: true })
      ),
      unwrap(
        client
          .from("campuses")
          .select("id, code, name")
          .order("name", { ascending: true })
      ),
    ]);

  return {
    enrollments,
    history,
    students,
    cycles,
    sections,
    campuses,
  };
}

export async function saveModuleEnrollment(payload, contextData = {}) {
  const client = ensureClient();
  const { cycles = [], sections = [] } = contextData;

  const selectedCycle = cycles.find((c) => c.id === payload.cycle_id) || null;
  const selectedSection =
    sections.find((s) => s.id === payload.section_id) || null;

  const row = {
    student_id: payload.student_id,
    cycle_id: payload.cycle_id || null,
    academic_period_id: selectedCycle?.academic_period_id || null,
    section_id: payload.section_id || null,
    campus_id: selectedSection?.campus_id || payload.campus_id || null,
    program: payload.program.trim(),
    modality: payload.modality,
    schedule_shift: mapShiftToScheduleShift(selectedSection?.shift),
    enrollment_date:
      payload.enrollment_date || new Date().toISOString().slice(0, 10),
    enrollment_status: payload.enrollment_status,
    tuition_status: payload.tuition_status,
    notes: payload.notes?.trim() || null,
    last_change_reason: payload.change_reason?.trim() || null,
  };

  if (payload.id) {
    return unwrap(
      client
        .from("student_enrollments")
        .update(row)
        .eq("id", payload.id)
        .select(ENROLLMENT_SELECT)
        .single()
    );
  }

  return unwrap(
    client
      .from("student_enrollments")
      .insert(row)
      .select(ENROLLMENT_SELECT)
      .single()
  );
}

export async function deleteModuleEnrollment(enrollmentId) {
  const client = ensureClient();
  return unwrap(
    client.from("student_enrollments").delete().eq("id", enrollmentId)
  );
}
