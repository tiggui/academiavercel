import { supabase } from "../lib/supabaseClient";

export const MATERIAL_TYPE_OPTIONS = [
  { value: "pdf", label: "Documento PDF" },
  { value: "presentacion", label: "Presentación" },
  { value: "video", label: "Video educativo" },
  { value: "enlace", label: "Enlace / Otro recurso" },
];

export const ASSESSMENT_TYPE_OPTIONS = [
  { value: "tarea", label: "Tarea" },
  { value: "cuestionario", label: "Cuestionario" },
  { value: "examen", label: "Examen" },
];

export const SUBMISSION_STATUS_OPTIONS = [
  { value: "entregado", label: "Entregado" },
  { value: "calificado", label: "Calificado" },
  { value: "devuelto", label: "Devuelto" },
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

export function getVideoEmbedUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (url.hostname.includes("youtube.com")) {
      const id = url.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (url.hostname === "youtu.be") {
      const id = url.pathname.replace("/", "");
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (url.hostname.includes("vimeo.com")) {
      const id = url.pathname.split("/").filter(Boolean)[0];
      if (id) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export async function uploadLmsFile(file, folder = "materials") {
  const client = ensureClient();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_");
  const path = `${folder}/${Date.now()}_${safeName}`;

  const { error } = await client.storage.from("lms-files").upload(path, file, {
    upsert: true,
  });

  if (error) {
    throw new Error(`Error al subir archivo: ${error.message}`);
  }

  const { data } = client.storage.from("lms-files").getPublicUrl(path);
  return {
    publicUrl: data.publicUrl,
    fileName: file.name,
  };
}

export async function fetchLmsEducatorBundle() {
  const client = ensureClient();

  const [materials, assessments, submissions, sections, courses, teachers] =
    await Promise.all([
      unwrap(
        client
          .from("lms_materials")
          .select(
            "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), teachers(id, full_name)"
          )
          .order("created_at", { ascending: false })
      ),
      unwrap(
        client
          .from("lms_assessments")
          .select(
            "*, academic_sections(id, code, name, shift), academic_courses(id, code, name), teachers(id, full_name)"
          )
          .order("created_at", { ascending: false })
      ),
      unwrap(
        client
          .from("lms_submissions")
          .select(
            "*, students(id, student_code, full_name, email), lms_assessments(id, title, assessment_type, max_score, section_id, academic_courses(name), academic_sections(name))"
          )
          .order("submitted_at", { ascending: false })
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
    ]);

  return {
    materials,
    assessments,
    submissions,
    sections,
    courses,
    teachers,
  };
}

export async function fetchStudentLmsBundle(studentId) {
  const client = ensureClient();

  const [enrollments, materials, assessments, submissions] = await Promise.all([
    unwrap(
      client
        .from("student_enrollments")
        .select("section_id")
        .eq("student_id", studentId)
        .in("enrollment_status", ["preinscrito", "matriculado", "en_curso"])
    ),
    unwrap(
      client
        .from("lms_materials")
        .select(
          "*, academic_sections(id, code, name), academic_courses(id, code, name), teachers(id, full_name)"
        )
        .eq("is_published", true)
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("lms_assessments")
        .select(
          "*, academic_sections(id, code, name), academic_courses(id, code, name), teachers(id, full_name)"
        )
        .eq("is_published", true)
        .order("due_at", { ascending: true })
    ),
    unwrap(
      client
        .from("lms_submissions")
        .select("*")
        .eq("student_id", studentId)
    ),
  ]);

  const enrolledSectionIds = enrollments
    .map((e) => e.section_id)
    .filter(Boolean);

  const visibleMaterials =
    enrolledSectionIds.length > 0
      ? materials.filter((m) => enrolledSectionIds.includes(m.section_id))
      : materials;

  const visibleAssessments =
    enrolledSectionIds.length > 0
      ? assessments.filter((a) => enrolledSectionIds.includes(a.section_id))
      : assessments;

  return {
    materials: visibleMaterials,
    assessments: visibleAssessments,
    submissions,
  };
}

export async function saveLmsMaterial(payload, userId) {
  const client = ensureClient();
  const row = {
    section_id: payload.section_id,
    course_id: payload.course_id || null,
    teacher_id: payload.teacher_id || null,
    title: payload.title.trim(),
    description: payload.description?.trim() || null,
    material_type: payload.material_type,
    resource_url: payload.resource_url.trim(),
    file_name: payload.file_name?.trim() || null,
    week_label: payload.week_label?.trim() || null,
    is_published: Boolean(payload.is_published),
    published_by: userId || null,
  };

  if (payload.id) {
    return unwrap(
      client
        .from("lms_materials")
        .update(row)
        .eq("id", payload.id)
        .select()
        .single()
    );
  }
  return unwrap(client.from("lms_materials").insert(row).select().single());
}

export async function deleteLmsMaterial(materialId) {
  const client = ensureClient();
  return unwrap(client.from("lms_materials").delete().eq("id", materialId));
}

export async function saveLmsAssessment(payload, userId) {
  const client = ensureClient();
  const row = {
    section_id: payload.section_id,
    course_id: payload.course_id || null,
    teacher_id: payload.teacher_id || null,
    assessment_type: payload.assessment_type,
    title: payload.title.trim(),
    instructions: payload.instructions?.trim() || null,
    due_at: payload.due_at || null,
    max_score: Number(payload.max_score) || 20,
    time_limit_minutes: payload.time_limit_minutes
      ? Number(payload.time_limit_minutes)
      : null,
    questions: Array.isArray(payload.questions) ? payload.questions : [],
    attachment_url: payload.attachment_url?.trim() || null,
    is_published: Boolean(payload.is_published),
    created_by: userId || null,
  };

  if (payload.id) {
    return unwrap(
      client
        .from("lms_assessments")
        .update(row)
        .eq("id", payload.id)
        .select()
        .single()
    );
  }
  return unwrap(client.from("lms_assessments").insert(row).select().single());
}

export async function deleteLmsAssessment(assessmentId) {
  const client = ensureClient();
  return unwrap(
    client.from("lms_assessments").delete().eq("id", assessmentId)
  );
}

export async function gradeLmsSubmission(
  submissionId,
  { score, teacher_feedback, submission_status, gradedBy }
) {
  const client = ensureClient();
  return unwrap(
    client
      .from("lms_submissions")
      .update({
        score: score === "" || score === null ? null : Number(score),
        teacher_feedback: teacher_feedback?.trim() || null,
        submission_status: submission_status || "calificado",
        graded_by: gradedBy || null,
        graded_at: new Date().toISOString(),
      })
      .eq("id", submissionId)
      .select()
      .single()
  );
}

export async function submitStudentAssessment({
  assessmentId,
  submissionText,
  attachmentUrl,
  attachmentName,
  answers,
}) {
  const client = ensureClient();
  return unwrap(
    client.rpc("submit_lms_assessment", {
      p_assessment_id: assessmentId,
      p_submission_text: submissionText || null,
      p_attachment_url: attachmentUrl || null,
      p_attachment_name: attachmentName || null,
      p_answers: answers || [],
    })
  );
}
