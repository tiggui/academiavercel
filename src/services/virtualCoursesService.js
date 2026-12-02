import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { getVideoEmbedUrl, uploadLmsFile } from "./lmsService";

export { getVideoEmbedUrl, uploadLmsFile };

export const VIRTUAL_LEVEL_OPTIONS = [
  { value: "basico", label: "Básico" },
  { value: "intermedio", label: "Intermedio" },
  { value: "avanzado", label: "Avanzado" },
];

export const VIRTUAL_LESSON_TYPE_OPTIONS = [
  { value: "video", label: "Video educativo" },
  { value: "pdf", label: "Documento PDF" },
  { value: "lectura", label: "Lectura / Guía" },
  { value: "tarea", label: "Tarea / Entrega" },
  { value: "evaluacion", label: "Evaluación calificada" },
];

export const VIRTUAL_ENROLLMENT_STATUS_OPTIONS = [
  { value: "solicitada", label: "Solicitada" },
  { value: "aprobada", label: "Aprobada (con acceso)" },
  { value: "completada", label: "Completada" },
  { value: "rechazada", label: "Rechazada" },
  { value: "cancelada", label: "Cancelada" },
];

export const VIRTUAL_PAYMENT_METHOD_OPTIONS = [
  { value: "yape", label: "Yape" },
  { value: "plin", label: "Plin" },
  { value: "transferencia", label: "Transferencia bancaria" },
  { value: "tarjeta", label: "Tarjeta / Pasarela" },
  { value: "efectivo", label: "Pago en caja / efectivo" },
  { value: "gratuito", label: "Exonerado / Gratuito" },
];

export const VIRTUAL_PAYMENT_STATUS_OPTIONS = [
  { value: "pendiente_verificacion", label: "Pendiente de verificación" },
  { value: "verificado", label: "Verificado" },
  { value: "rechazado", label: "Rechazado" },
  { value: "reembolsado", label: "Reembolsado" },
];

function ensureClient() {
  if (!isSupabaseConfigured || !supabase) {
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

/**
 * Catálogo público / explorador de cursos virtuales publicados con sus unidades.
 */
export async function fetchPublishedVirtualCatalog() {
  if (!isSupabaseConfigured || !supabase) {
    return { courses: [], units: [], previewLessons: [] };
  }

  const [coursesRes, unitsRes, previewsRes] = await Promise.all([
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
        "id, unit_id, course_id, lesson_order, title, lesson_type, description, video_url, pdf_url, pdf_name, content_body, duration_minutes, is_preview"
      )
      .eq("is_published", true)
      .eq("is_preview", true)
      .order("lesson_order", { ascending: true }),
  ]);

  return {
    courses: coursesRes.data || [],
    units: unitsRes.data || [],
    previewLessons: previewsRes.data || [],
  };
}

/**
 * Carga integral para administración, coordinación, tesorería y docentes de cursos virtuales.
 */
export async function fetchVirtualAcademyBundle() {
  const client = ensureClient();

  const [
    courses,
    units,
    lessons,
    answerKeys,
    enrollments,
    payments,
    submissions,
    certificates,
    teachers,
    students,
  ] = await Promise.all([
    unwrap(
      client
        .from("virtual_courses")
        .select("*, teachers(id, full_name, specialty)")
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("virtual_course_units")
        .select("*")
        .order("unit_order", { ascending: true })
    ),
    unwrap(
      client
        .from("virtual_course_lessons")
        .select("*")
        .order("lesson_order", { ascending: true })
    ),
    unwrap(client.from("virtual_lesson_answer_keys").select("*")).catch(
      () => []
    ),
    unwrap(
      client
        .from("virtual_enrollments")
        .select(
          "*, virtual_courses(id, code, title, price, currency, is_free, estimated_hours, min_passing_score, min_completion_pct), students(id, student_code, full_name, email, phone)"
        )
        .order("requested_at", { ascending: false })
    ),
    unwrap(
      client
        .from("virtual_payments")
        .select(
          "*, virtual_courses(id, code, title), students(id, student_code, full_name, email), virtual_enrollments(id, enrollment_code, status, access_granted)"
        )
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("virtual_lesson_submissions")
        .select(
          "*, virtual_course_lessons(id, title, lesson_type, max_score), virtual_courses(id, code, title), students(id, student_code, full_name, email)"
        )
        .order("submitted_at", { ascending: false })
    ).catch(() => []),
    unwrap(
      client
        .from("virtual_certificates")
        .select(
          "*, virtual_courses(id, code, title, category, level), students(id, student_code, full_name, email)"
        )
        .order("issued_at", { ascending: false })
    ).catch(() => []),
    unwrap(
      client
        .from("teachers")
        .select("id, full_name, specialty, status")
        .eq("status", "activo")
        .order("full_name", { ascending: true })
    ).catch(() => []),
    unwrap(
      client
        .from("students")
        .select("id, student_code, full_name, email")
        .order("full_name", { ascending: true })
    ).catch(() => []),
  ]);

  return {
    courses: courses || [],
    units: units || [],
    lessons: lessons || [],
    answerKeys: answerKeys || [],
    enrollments: enrollments || [],
    payments: payments || [],
    submissions: submissions || [],
    certificates: certificates || [],
    teachers: teachers || [],
    students: students || [],
  };
}

/**
 * Crea o actualiza un curso virtual.
 */
export async function saveVirtualCourse(courseId, payload, createdBy) {
  const client = ensureClient();
  const numericPrice = Number(payload.price || 0);
  const row = {
    code: payload.code?.trim() || undefined,
    title: payload.title.trim(),
    category: payload.category?.trim() || "Matemática",
    level: payload.level || "basico",
    short_description: payload.shortDescription?.trim() || "",
    syllabus_summary: payload.syllabusSummary?.trim() || "",
    cover_color: payload.coverColor || "#2563eb",
    image_url: payload.imageUrl?.trim() || null,
    teacher_id: payload.teacherId || null,
    price: payload.isFree ? 0 : numericPrice,
    currency: payload.currency || "PEN",
    is_free: Boolean(payload.isFree || numericPrice === 0),
    estimated_hours: Number(payload.estimatedHours || 12),
    min_passing_score: Number(payload.minPassingScore ?? 11),
    min_completion_pct: Number(payload.minCompletionPct ?? 80),
    is_published: Boolean(payload.isPublished),
    is_featured: Boolean(payload.isFeatured),
  };

  if (courseId) {
    return unwrap(
      client
        .from("virtual_courses")
        .update(row)
        .eq("id", courseId)
        .select()
        .single()
    );
  }

  return unwrap(
    client
      .from("virtual_courses")
      .insert({ ...row, code: row.code || "", created_by: createdBy || null })
      .select()
      .single()
  );
}

export async function toggleVirtualCoursePublish(courseId, isPublished) {
  const client = ensureClient();
  return unwrap(
    client
      .from("virtual_courses")
      .update({ is_published: isPublished })
      .eq("id", courseId)
      .select()
      .single()
  );
}

export async function deleteVirtualCourse(courseId) {
  const client = ensureClient();
  await unwrap(client.from("virtual_courses").delete().eq("id", courseId));
}

export async function saveVirtualUnit(unitId, payload) {
  const client = ensureClient();
  const row = {
    course_id: payload.courseId,
    unit_order: Number(payload.unitOrder || 1),
    title: payload.title.trim(),
    description: payload.description?.trim() || "",
    is_published: payload.isPublished !== false,
  };

  if (unitId) {
    return unwrap(
      client
        .from("virtual_course_units")
        .update(row)
        .eq("id", unitId)
        .select()
        .single()
    );
  }

  return unwrap(
    client.from("virtual_course_units").insert(row).select().single()
  );
}

export async function deleteVirtualUnit(unitId) {
  const client = ensureClient();
  await unwrap(client.from("virtual_course_units").delete().eq("id", unitId));
}

/**
 * Crea o actualiza una lección (y su clave de respuestas si es evaluación).
 */
export async function saveVirtualLesson(lessonId, payload) {
  const client = ensureClient();
  const sanitizedQuestions =
    payload.lessonType === "evaluacion"
      ? (payload.questions || []).map((q) => ({
          prompt: (q.prompt || "").trim(),
          options: (q.options || []).map((opt) => String(opt || "").trim()),
        }))
      : [];

  const correctAnswers =
    payload.lessonType === "evaluacion"
      ? (payload.questions || []).map((q) => Number(q.correctIndex ?? 0))
      : [];

  const row = {
    unit_id: payload.unitId,
    course_id: payload.courseId,
    lesson_order: Number(payload.lessonOrder || 1),
    title: payload.title.trim(),
    lesson_type: payload.lessonType,
    description: payload.description?.trim() || "",
    video_url: payload.videoUrl?.trim() || null,
    pdf_url: payload.pdfUrl?.trim() || null,
    pdf_name: payload.pdfName?.trim() || null,
    content_body: payload.contentBody?.trim() || null,
    duration_minutes: Number(payload.durationMinutes || 15),
    is_preview: Boolean(payload.isPreview),
    is_published: payload.isPublished !== false,
    due_date: payload.dueDate || null,
    max_score: Number(payload.maxScore || 20),
    questions: sanitizedQuestions,
  };

  const saved = lessonId
    ? await unwrap(
        client
          .from("virtual_course_lessons")
          .update(row)
          .eq("id", lessonId)
          .select()
          .single()
      )
    : await unwrap(
        client.from("virtual_course_lessons").insert(row).select().single()
      );

  if (payload.lessonType === "evaluacion") {
    await unwrap(
      client.from("virtual_lesson_answer_keys").upsert(
        {
          lesson_id: saved.id,
          correct_answers: correctAnswers,
        },
        { onConflict: "lesson_id" }
      )
    );
  }

  return saved;
}

export async function deleteVirtualLesson(lessonId) {
  const client = ensureClient();
  await unwrap(
    client.from("virtual_course_lessons").delete().eq("id", lessonId)
  );
}

/**
 * Solicita inscripción en un curso virtual (estudiante o gestor).
 */
export async function requestVirtualEnrollment({
  courseId,
  studentId,
  requestNotes,
}) {
  const client = ensureClient();
  return unwrap(
    client
      .from("virtual_enrollments")
      .insert({
        enrollment_code: "",
        course_id: courseId,
        student_id: studentId,
        request_notes: requestNotes?.trim() || null,
      })
      .select(
        "*, virtual_courses(id, code, title, price, currency, is_free)"
      )
      .single()
  );
}

/**
 * Aprueba, rechaza o habilita/revoca el acceso de una inscripción virtual.
 */
export async function updateVirtualEnrollmentAccess(enrollmentId, updates) {
  const client = ensureClient();
  const payload = {};
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.paymentStatus !== undefined) {
    payload.payment_status = updates.paymentStatus;
  }
  if (updates.accessGranted !== undefined) {
    payload.access_granted = Boolean(updates.accessGranted);
  }
  if (updates.reviewerNotes !== undefined) {
    payload.reviewer_notes = updates.reviewerNotes?.trim() || null;
  }
  if (updates.reviewedBy) {
    payload.reviewed_by = updates.reviewedBy;
  }

  return unwrap(
    client
      .from("virtual_enrollments")
      .update(payload)
      .eq("id", enrollmentId)
      .select()
      .single()
  );
}

/**
 * Registra un comprobante de pago virtual enviado por el estudiante o tesorería.
 */
export async function submitVirtualPayment({
  enrollmentId,
  courseId,
  studentId,
  amount,
  currency = "PEN",
  paymentMethod,
  operationReference,
  receiptUrl,
  receiptName,
  notes,
  autoVerify = false,
}) {
  const client = ensureClient();
  const payload = {
    payment_code: "",
    enrollment_id: enrollmentId,
    course_id: courseId,
    student_id: studentId,
    amount: Number(amount || 0),
    currency,
    payment_method: paymentMethod || "yape",
    operation_reference: operationReference?.trim() || null,
    receipt_url: receiptUrl?.trim() || null,
    receipt_name: receiptName?.trim() || null,
    notes: notes?.trim() || null,
  };

  if (autoVerify) {
    payload.payment_status = "verificado";
  }

  return unwrap(
    client.from("virtual_payments").insert(payload).select().single()
  );
}

/**
 * Verifica, rechaza o reembolsa un pago virtual (dispara el control de acceso).
 */
export async function updateVirtualPaymentStatus(
  paymentId,
  paymentStatus,
  notes = ""
) {
  const client = ensureClient();
  return unwrap(
    client
      .from("virtual_payments")
      .update({
        payment_status: paymentStatus,
        notes: notes?.trim() || null,
      })
      .eq("id", paymentId)
      .select()
      .single()
  );
}

/**
 * Carga completa del estudiante para sus cursos virtuales, pagos, aula virtual, progreso y certificados.
 */
export async function fetchStudentVirtualAcademyBundle(studentId) {
  const client = ensureClient();
  const [
    catalog,
    enrollments,
    payments,
    lessons,
    progress,
    submissions,
    certificates,
  ] = await Promise.all([
    fetchPublishedVirtualCatalog(),
    unwrap(
      client
        .from("virtual_enrollments")
        .select(
          "*, virtual_courses(*, teachers(id, full_name, specialty))"
        )
        .eq("student_id", studentId)
        .order("requested_at", { ascending: false })
    ),
    unwrap(
      client
        .from("virtual_payments")
        .select("*, virtual_courses(id, code, title)")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("virtual_course_lessons")
        .select("*")
        .eq("is_published", true)
        .order("lesson_order", { ascending: true })
    ),
    unwrap(
      client
        .from("virtual_lesson_progress")
        .select("*")
        .eq("student_id", studentId)
    ),
    unwrap(
      client
        .from("virtual_lesson_submissions")
        .select("*")
        .eq("student_id", studentId)
    ),
    unwrap(
      client
        .from("virtual_certificates")
        .select("*, virtual_courses(id, code, title, category, level)")
        .eq("student_id", studentId)
        .eq("status", "emitido")
        .order("issued_at", { ascending: false })
    ),
  ]);

  return {
    courses: catalog.courses,
    units: catalog.units,
    enrollments: enrollments || [],
    payments: payments || [],
    lessons: lessons || [],
    progress: progress || [],
    submissions: submissions || [],
    certificates: certificates || [],
  };
}

export async function toggleLessonCompletion(lessonId, completed = true) {
  const client = ensureClient();
  return unwrap(
    client.rpc("toggle_virtual_lesson_completion", {
      p_lesson_id: lessonId,
      p_completed: completed,
    })
  );
}

export async function submitVirtualLessonActivity({
  lessonId,
  submissionText,
  attachmentUrl,
  attachmentName,
  answers,
}) {
  const client = ensureClient();
  return unwrap(
    client.rpc("submit_virtual_lesson_activity", {
      p_lesson_id: lessonId,
      p_submission_text: submissionText || null,
      p_attachment_url: attachmentUrl || null,
      p_attachment_name: attachmentName || null,
      p_answers: answers || [],
    })
  );
}

export async function gradeVirtualLessonSubmission(
  submissionId,
  { score, feedback, status = "calificado" }
) {
  const client = ensureClient();
  return unwrap(
    client
      .from("virtual_lesson_submissions")
      .update({
        score: score === "" || score === null ? null : Number(score),
        teacher_feedback: feedback?.trim() || null,
        status,
        graded_at: new Date().toISOString(),
      })
      .eq("id", submissionId)
      .select()
      .single()
  );
}

export async function emitVirtualCertificate(enrollmentId, notes = "") {
  const client = ensureClient();
  return unwrap(
    client.rpc("emit_virtual_certificate", {
      p_enrollment_id: enrollmentId,
      p_notes: notes?.trim() || null,
    })
  );
}

export async function revokeVirtualCertificate(certificateId, notes = "") {
  const client = ensureClient();
  return unwrap(
    client
      .from("virtual_certificates")
      .update({
        status: "revocado",
        notes: notes?.trim() || null,
      })
      .eq("id", certificateId)
      .select()
      .single()
  );
}
