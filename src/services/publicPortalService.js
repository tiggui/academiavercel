import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

export const COURSE_IMAGE_PRESETS = [
  { label: "Matemática / Álgebra", value: "/images/courses/math-course.svg" },
  { label: "Ciencias / Física / Química", value: "/images/courses/science-course.svg" },
  { label: "Comunicación / Letras", value: "/images/courses/letters-course.svg" },
  { label: "Humanidades / Historia", value: "/images/courses/humanities-course.jpg" },
];

export function getCourseImage(course) {
  if (course?.image_url) return course.image_url;
  const label = `${course?.academic_areas?.name || ""} ${course?.category || ""} ${course?.code || ""} ${course?.title || course?.name || ""}`.toLowerCase();
  if (label.includes("cien") || label.includes("fís") || label.includes("fis") || label.includes("quím") || label.includes("bio")) {
    return "/images/courses/science-course.svg";
  }
  if (label.includes("comun") || label.includes("letra") || label.includes("leng") || label.includes("verbal")) {
    return "/images/courses/letters-course.svg";
  }
  if (label.includes("human") || label.includes("hist") || label.includes("filos")) {
    return "/images/courses/humanities-course.jpg";
  }
  return "/images/courses/math-course.svg";
}

export async function fetchPublicPortalCatalog() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      academyName: "Academia Vercel",
      supportEmail: "admisiones@academiavercel.edu",
      allowSelfRegistration: true,
      areas: [],
      courses: [],
      cycles: [],
      sections: [],
      schedules: [],
      campuses: [],
      virtualCourses: [],
      virtualUnits: [],
      virtualPreviews: [],
    };
  }

  const [
    areasRes,
    coursesRes,
    cyclesRes,
    sectionsRes,
    schedulesRes,
    campusesRes,
    settingsRes,
    virtualCoursesRes,
    virtualUnitsRes,
    virtualPreviewsRes,
  ] = await Promise.all([
    supabase
      .from("academic_areas")
      .select("id, code, name, description, color_hex")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("academic_courses")
      .select(
        "id, area_id, code, name, weekly_hours, credits, description, image_url, academic_areas(id, code, name, color_hex)"
      )
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("academic_cycles")
      .select("id, code, name, cycle_type, start_date, end_date, status, description")
      .eq("is_active", true)
      .order("start_date", { ascending: false }),
    supabase
      .from("academic_sections")
      .select(
        "id, cycle_id, campus_id, code, name, shift, modality, max_capacity, status, notes, academic_cycles(id, code, name), campuses(id, name, city)"
      )
      .in("status", ["abierta", "en_curso"])
      .order("name", { ascending: true }),
    supabase
      .from("class_schedules")
      .select(
        "id, section_id, course_id, classroom_id, day_of_week, start_time, end_time, modality, academic_courses(id, code, name), classrooms(id, code, name)"
      )
      .eq("is_active", true)
      .order("day_of_week", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase
      .from("campuses")
      .select("id, code, name, city, address, phone, email, manager_name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("system_settings")
      .select("key, value")
      .in("key", [
        "academy_name",
        "support_email",
        "allow_student_self_registration",
      ]),
    supabase
      .from("virtual_courses")
      .select("*, teachers(id, full_name, specialty)")
      .eq("is_published", true)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("virtual_course_units")
      .select("id, course_id, unit_order, title, description")
      .eq("is_published", true)
      .order("unit_order", { ascending: true }),
    supabase
      .from("virtual_course_lessons")
      .select(
        "id, unit_id, course_id, lesson_order, title, lesson_type, description, video_url, content_body, duration_minutes, is_preview"
      )
      .eq("is_published", true)
      .eq("is_preview", true)
      .order("lesson_order", { ascending: true }),
  ]);

  const settingsMap = {};
  for (const row of settingsRes.data || []) {
    settingsMap[row.key] = row.value;
  }

  return {
    academyName: settingsMap.academy_name || "Academia Vercel",
    supportEmail: settingsMap.support_email || "admisiones@academiavercel.edu",
    allowSelfRegistration:
      settingsMap.allow_student_self_registration !== "false",
    areas: areasRes.data || [],
    courses: coursesRes.data || [],
    cycles: cyclesRes.data || [],
    sections: sectionsRes.data || [],
    schedules: schedulesRes.data || [],
    campuses: campusesRes.data || [],
    virtualCourses: virtualCoursesRes.data || [],
    virtualUnits: virtualUnitsRes.data || [],
    virtualPreviews: virtualPreviewsRes.data || [],
  };
}

/**
 * Verifica públicamente la validez de un certificado emitido por código CERT-... o hash.
 */
export async function verifyPublicCertificate(rawCode) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase no está configurado.");
  }

  const normalized = String(rawCode || "").trim().toUpperCase();
  if (!normalized) {
    throw new Error("Ingresa un código de certificado o hash de verificación.");
  }

  const { data, error } = await supabase
    .from("virtual_certificates")
    .select(
      "id, certificate_code, verification_hash, student_name_snapshot, course_title_snapshot, final_score, completion_pct, hours_certified, issued_at, status"
    )
    .or(`certificate_code.eq.${normalized},verification_hash.eq.${normalized}`)
    .eq("status", "emitido")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data || null;
}

/**
 * Permite a un estudiante ya autenticado preinscribirse directamente en un curso / sección.
 */
export async function selfEnrollStudent({
  studentId,
  program,
  section,
  cycle,
  notes,
}) {
  if (!supabase) {
    throw new Error("Supabase no está configurado.");
  }

  // Evitar duplicado en la misma sección y ciclo activo
  if (section?.id) {
    const { data: existing, error: checkError } = await supabase
      .from("student_enrollments")
      .select("id, enrollment_code")
      .eq("student_id", studentId)
      .eq("section_id", section.id)
      .in("enrollment_status", ["preinscrito", "matriculado", "en_curso"])
      .maybeSingle();

    if (checkError) {
      throw new Error(checkError.message);
    }
    if (existing) {
      throw new Error(
        `Ya tienes una inscripción activa en esta sección (${existing.enrollment_code || "registrada"}).`
      );
    }
  }

  const row = {
    student_id: studentId,
    cycle_id: section?.cycle_id || cycle?.id || null,
    section_id: section?.id || null,
    campus_id: section?.campus_id || null,
    program: program.trim(),
    modality: section?.modality === "virtual" ? "virtual" : "presencial",
    schedule_shift: section?.shift === "noche" ? "nocturna" : "diurna",
    enrollment_date: new Date().toISOString().slice(0, 10),
    enrollment_status: "preinscrito",
    tuition_status: "pendiente",
    notes: notes?.trim() || null,
    last_change_reason: "Inscripción en curso desde el portal estudiantil",
  };

  const { data, error } = await supabase
    .from("student_enrollments")
    .insert(row)
    .select(
      "*, academic_cycles(id, code, name), academic_sections(id, code, name, shift)"
    )
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}


/**
 * Obtiene el horario semanal de los ciclos/secciones donde el estudiante está inscrito.
 */
export async function fetchStudentCycleSchedules(enrollments = []) {
  if (!isSupabaseConfigured || !supabase) return [];

  const activeEnrollments = (enrollments || []).filter(
    (e) => e.enrollment_status !== "retirado"
  );
  if (activeEnrollments.length === 0) return [];

  const sectionIds = [
    ...new Set(activeEnrollments.map((e) => e.section_id).filter(Boolean)),
  ];
  const cycleIdsWithoutSection = [
    ...new Set(
      activeEnrollments
        .filter((e) => !e.section_id && e.cycle_id)
        .map((e) => e.cycle_id)
    ),
  ];

  let targetSectionIds = [...sectionIds];
  if (cycleIdsWithoutSection.length > 0) {
    const { data: cycleSections } = await supabase
      .from("academic_sections")
      .select("id")
      .in("cycle_id", cycleIdsWithoutSection);
    for (const row of cycleSections || []) {
      if (!targetSectionIds.includes(row.id)) {
        targetSectionIds.push(row.id);
      }
    }
  }

  if (targetSectionIds.length === 0) return [];

  const { data, error } = await supabase
    .from("class_schedules")
    .select(
      "id, section_id, course_id, teacher_id, classroom_id, day_of_week, start_time, end_time, modality, meeting_link, resources, notes, academic_courses(id, code, name), academic_sections(id, code, name, shift, cycle_id, academic_cycles(id, code, name)), classrooms(id, code, name)"
    )
    .in("section_id", targetSectionIds)
    .eq("is_active", true)
    .order("day_of_week", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}
