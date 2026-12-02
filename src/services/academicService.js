import { supabase } from "../lib/supabaseClient";

export const CYCLE_TYPE_OPTIONS = [
  { value: "anual", label: "Anual" },
  { value: "semestral", label: "Semestral" },
  { value: "intensivo", label: "Intensivo" },
  { value: "verano", label: "Verano" },
  { value: "repaso", label: "Repaso" },
];

export const CYCLE_STATUS_OPTIONS = [
  { value: "planificado", label: "Planificado" },
  { value: "en_curso", label: "En curso" },
  { value: "finalizado", label: "Finalizado" },
];

export const SHIFT_OPTIONS = [
  { value: "mañana", label: "Mañana", hoursHint: "07:00 – 13:00" },
  { value: "tarde", label: "Tarde", hoursHint: "14:00 – 18:30" },
  { value: "noche", label: "Noche", hoursHint: "18:30 – 22:00" },
];

export const MODALITY_OPTIONS = [
  { value: "presencial", label: "Presencial" },
  { value: "virtual", label: "Virtual" },
];

export const SECTION_STATUS_OPTIONS = [
  { value: "abierta", label: "Abierta" },
  { value: "en_curso", label: "En curso" },
  { value: "cerrada", label: "Cerrada" },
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

function toMinutes(timeStr) {
  const [h, m] = String(timeStr || "00:00")
    .slice(0, 5)
    .split(":")
    .map(Number);
  return h * 60 + m;
}

/**
 * Detecta cruces de horario en sección, docente o aula presencial.
 */
export function detectScheduleConflicts(candidate, existingSchedules) {
  const conflicts = [];
  if (!candidate.is_active) return conflicts;

  const candStart = toMinutes(candidate.start_time);
  const candEnd = toMinutes(candidate.end_time);
  const candDay = Number(candidate.day_of_week);

  for (const item of existingSchedules || []) {
    if (!item.is_active) continue;
    if (candidate.id && item.id === candidate.id) continue;
    if (Number(item.day_of_week) !== candDay) continue;

    const itemStart = toMinutes(item.start_time);
    const itemEnd = toMinutes(item.end_time);
    const overlaps = candStart < itemEnd && itemStart < candEnd;
    if (!overlaps) continue;

    if (item.section_id === candidate.section_id) {
      conflicts.push(
        `La sección ya tiene "${item.academic_courses?.name || "otra clase"}" de ${item.start_time.slice(0, 5)} a ${item.end_time.slice(0, 5)}.`
      );
    }
    if (candidate.teacher_id && item.teacher_id === candidate.teacher_id) {
      conflicts.push(
        `El profesor ya dicta "${item.academic_courses?.name || "otra clase"}" en ${item.academic_sections?.name || "otra sección"} de ${item.start_time.slice(0, 5)} a ${item.end_time.slice(0, 5)}.`
      );
    }
    if (
      candidate.modality === "presencial" &&
      candidate.classroom_id &&
      item.classroom_id === candidate.classroom_id
    ) {
      conflicts.push(
        `El aula ya está ocupada de ${item.start_time.slice(0, 5)} a ${item.end_time.slice(0, 5)}.`
      );
    }
  }

  return conflicts;
}

export async function fetchAcademicBundle() {
  const client = ensureClient();

  const [areas, courses, cycles, sections, schedules] = await Promise.all([
    unwrap(
      client
        .from("academic_areas")
        .select("*")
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
        .from("academic_cycles")
        .select("*, academic_periods(id, code, name)")
        .order("start_date", { ascending: false })
    ),
    unwrap(
      client
        .from("academic_sections")
        .select(
          "*, academic_cycles(id, code, name), campuses(id, code, name), classrooms(id, code, name)"
        )
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("class_schedules")
        .select(
          "*, academic_sections(id, code, name, shift, modality, cycle_id), academic_courses(id, code, name, academic_areas(id, name, color_hex)), teachers(id, teacher_code, full_name), classrooms(id, code, name)"
        )
        .order("day_of_week", { ascending: true })
        .order("start_time", { ascending: true })
    ),
  ]);

  return { areas, courses, cycles, sections, schedules };
}

// Áreas académicas
export async function saveAcademicArea(area) {
  const client = ensureClient();
  const payload = {
    code: area.code.trim().toUpperCase(),
    name: area.name.trim(),
    description: area.description?.trim() || null,
    color_hex: area.color_hex || "#3b82f6",
    is_active: Boolean(area.is_active),
  };

  if (area.id) {
    return unwrap(
      client
        .from("academic_areas")
        .update(payload)
        .eq("id", area.id)
        .select()
        .single()
    );
  }
  return unwrap(
    client.from("academic_areas").insert(payload).select().single()
  );
}

export async function deleteAcademicArea(areaId) {
  const client = ensureClient();
  return unwrap(client.from("academic_areas").delete().eq("id", areaId));
}

// Cursos académicos
export async function saveAcademicCourse(course) {
  const client = ensureClient();
  const payload = {
    area_id: course.area_id,
    code: course.code.trim().toUpperCase(),
    name: course.name.trim(),
    weekly_hours: Number(course.weekly_hours),
    credits: Number(course.credits ?? 3),
    description: course.description?.trim() || null,
    image_url: course.image_url?.trim() || null,
    is_active: Boolean(course.is_active),
  };

  if (course.id) {
    return unwrap(
      client
        .from("academic_courses")
        .update(payload)
        .eq("id", course.id)
        .select("*, academic_areas(id, code, name, color_hex)")
        .single()
    );
  }
  return unwrap(
    client
      .from("academic_courses")
      .insert(payload)
      .select("*, academic_areas(id, code, name, color_hex)")
      .single()
  );
}

export async function deleteAcademicCourse(courseId) {
  const client = ensureClient();
  return unwrap(client.from("academic_courses").delete().eq("id", courseId));
}

// Ciclos académicos
export async function saveAcademicCycle(cycle) {
  const client = ensureClient();
  const payload = {
    academic_period_id: cycle.academic_period_id || null,
    code: cycle.code.trim().toUpperCase(),
    name: cycle.name.trim(),
    cycle_type: cycle.cycle_type,
    start_date: cycle.start_date,
    end_date: cycle.end_date,
    status: cycle.status,
    description: cycle.description?.trim() || null,
    is_active: Boolean(cycle.is_active),
  };

  if (cycle.id) {
    return unwrap(
      client
        .from("academic_cycles")
        .update(payload)
        .eq("id", cycle.id)
        .select("*, academic_periods(id, code, name)")
        .single()
    );
  }
  return unwrap(
    client
      .from("academic_cycles")
      .insert(payload)
      .select("*, academic_periods(id, code, name)")
      .single()
  );
}

export async function deleteAcademicCycle(cycleId) {
  const client = ensureClient();
  return unwrap(client.from("academic_cycles").delete().eq("id", cycleId));
}

// Secciones
export async function saveAcademicSection(section) {
  const client = ensureClient();
  const payload = {
    cycle_id: section.cycle_id,
    campus_id: section.campus_id || null,
    classroom_id: section.classroom_id || null,
    code: section.code.trim().toUpperCase(),
    name: section.name.trim(),
    shift: section.shift,
    modality: section.modality,
    max_capacity: Number(section.max_capacity),
    status: section.status,
    notes: section.notes?.trim() || null,
  };

  if (section.id) {
    return unwrap(
      client
        .from("academic_sections")
        .update(payload)
        .eq("id", section.id)
        .select(
          "*, academic_cycles(id, code, name), campuses(id, code, name), classrooms(id, code, name)"
        )
        .single()
    );
  }
  return unwrap(
    client
      .from("academic_sections")
      .insert(payload)
      .select(
        "*, academic_cycles(id, code, name), campuses(id, code, name), classrooms(id, code, name)"
      )
      .single()
  );
}

export async function deleteAcademicSection(sectionId) {
  const client = ensureClient();
  return unwrap(client.from("academic_sections").delete().eq("id", sectionId));
}

// Programación de clases
export async function saveClassSchedule(schedule) {
  const client = ensureClient();
  const payload = {
    section_id: schedule.section_id,
    course_id: schedule.course_id,
    teacher_id: schedule.teacher_id || null,
    classroom_id:
      schedule.modality === "virtual" ? null : schedule.classroom_id || null,
    day_of_week: Number(schedule.day_of_week),
    start_time: schedule.start_time,
    end_time: schedule.end_time,
    modality: schedule.modality,
    meeting_link:
      schedule.modality === "virtual"
        ? schedule.meeting_link?.trim() || null
        : null,
    resources: Array.isArray(schedule.resources) ? schedule.resources : [],
    is_active: Boolean(schedule.is_active),
    notes: schedule.notes?.trim() || null,
  };

  if (schedule.id) {
    return unwrap(
      client
        .from("class_schedules")
        .update(payload)
        .eq("id", schedule.id)
        .select(
          "*, academic_sections(id, code, name, shift, modality, cycle_id), academic_courses(id, code, name, academic_areas(id, name, color_hex)), teachers(id, teacher_code, full_name), classrooms(id, code, name)"
        )
        .single()
    );
  }
  return unwrap(
    client
      .from("class_schedules")
      .insert(payload)
      .select(
        "*, academic_sections(id, code, name, shift, modality, cycle_id), academic_courses(id, code, name, academic_areas(id, name, color_hex)), teachers(id, teacher_code, full_name), classrooms(id, code, name)"
      )
      .single()
  );
}

export async function deleteClassSchedule(scheduleId) {
  const client = ensureClient();
  return unwrap(
    client.from("class_schedules").delete().eq("id", scheduleId)
  );
}
