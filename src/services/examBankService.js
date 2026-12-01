import { supabase } from "../lib/supabaseClient";

export const DIFFICULTY_OPTIONS = [
  { value: "basico", label: "Básico" },
  { value: "intermedio", label: "Intermedio" },
  { value: "avanzado", label: "Avanzado" },
];

export const EXAM_TYPE_OPTIONS = [
  { value: "simulacro", label: "Examen simulacro" },
  { value: "evaluacion_programada", label: "Evaluación programada" },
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

export async function fetchExamModuleEducatorBundle() {
  const client = ensureClient();

  const [questions, exams, attempts, courses, cycles, sections] =
    await Promise.all([
      unwrap(
        client
          .from("question_bank")
          .select(
            "*, question_bank_solutions(correct_index, explanation), academic_courses(id, code, name, academic_areas(id, name, color_hex))"
          )
          .order("created_at", { ascending: false })
      ),
      unwrap(
        client
          .from("exams")
          .select(
            "*, academic_cycles(id, code, name), academic_sections(id, code, name), academic_courses(id, code, name), exam_questions(question_id, question_order, points_override)"
          )
          .order("created_at", { ascending: false })
      ),
      unwrap(
        client
          .from("exam_attempts")
          .select(
            "*, students(id, student_code, full_name, email), exams(id, title, exam_type)"
          )
          .order("submitted_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false })
      ),
      unwrap(
        client
          .from("academic_courses")
          .select("id, code, name, academic_areas(name)")
          .order("name", { ascending: true })
      ),
      unwrap(
        client
          .from("academic_cycles")
          .select("id, code, name")
          .order("start_date", { ascending: false })
      ),
      unwrap(
        client
          .from("academic_sections")
          .select("id, code, name, shift")
          .order("name", { ascending: true })
      ),
    ]);

  return {
    questions,
    exams,
    attempts,
    courses,
    cycles,
    sections,
  };
}

export async function fetchStudentExamsBundle(studentId) {
  const client = ensureClient();

  const [enrollments, exams, allAttempts] = await Promise.all([
    unwrap(
      client
        .from("student_enrollments")
        .select("section_id")
        .eq("student_id", studentId)
        .in("enrollment_status", ["preinscrito", "matriculado", "en_curso"])
    ),
    unwrap(
      client
        .from("exams")
        .select(
          "*, academic_cycles(name), academic_sections(name), academic_courses(name), exam_questions(question_id, question_order, points_override, question_bank(id, course_id, topic, difficulty, prompt, options, points, academic_courses(name)))"
        )
        .eq("is_published", true)
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("exam_attempts")
        .select(
          "*, students(id, student_code, full_name), exams(id, title, exam_type)"
        )
        .in("status", ["calificado", "tiempo_agotado"])
        .order("score", { ascending: false })
        .order("duration_seconds", { ascending: true })
    ),
  ]);

  const enrolledSectionIds = enrollments
    .map((e) => e.section_id)
    .filter(Boolean);

  const visibleExams = exams.filter(
    (ex) =>
      !ex.section_id ||
      enrolledSectionIds.length === 0 ||
      enrolledSectionIds.includes(ex.section_id)
  );

  const myAttempts = allAttempts.filter((a) => a.student_id === studentId);

  return {
    exams: visibleExams,
    myAttempts,
    allAttempts,
  };
}

export async function saveQuestion(payload, userId) {
  const client = ensureClient();
  const options = (payload.options || []).map((o) => String(o || "").trim());

  const questionRow = {
    course_id: payload.course_id,
    topic: payload.topic.trim(),
    difficulty: payload.difficulty || "intermedio",
    prompt: payload.prompt.trim(),
    options,
    points: Number(payload.points) || 4,
    is_active: Boolean(payload.is_active),
    created_by: userId || null,
  };

  let savedQuestion;
  if (payload.id) {
    savedQuestion = await unwrap(
      client
        .from("question_bank")
        .update(questionRow)
        .eq("id", payload.id)
        .select()
        .single()
    );
  } else {
    savedQuestion = await unwrap(
      client.from("question_bank").insert(questionRow).select().single()
    );
  }

  await unwrap(
    client
      .from("question_bank_solutions")
      .upsert(
        {
          question_id: savedQuestion.id,
          correct_index: Number(payload.correct_index) || 0,
          explanation: payload.explanation?.trim() || null,
        },
        { onConflict: "question_id" }
      )
  );

  return savedQuestion;
}

export async function deleteQuestion(questionId) {
  const client = ensureClient();
  return unwrap(client.from("question_bank").delete().eq("id", questionId));
}

export async function saveExam(payload, selectedQuestionIds, userId) {
  const client = ensureClient();
  const row = {
    exam_type: payload.exam_type || "simulacro",
    title: payload.title.trim(),
    description: payload.description?.trim() || null,
    cycle_id: payload.cycle_id || null,
    section_id: payload.section_id || null,
    course_id: payload.course_id || null,
    time_limit_minutes: Number(payload.time_limit_minutes) || 60,
    scheduled_start: payload.scheduled_start || null,
    scheduled_end: payload.scheduled_end || null,
    penalty_wrong: Number(payload.penalty_wrong) || 0,
    shuffle_questions: Boolean(payload.shuffle_questions),
    is_published: Boolean(payload.is_published),
    created_by: userId || null,
  };

  let savedExam;
  if (payload.id) {
    savedExam = await unwrap(
      client.from("exams").update(row).eq("id", payload.id).select().single()
    );
  } else {
    savedExam = await unwrap(
      client.from("exams").insert(row).select().single()
    );
  }

  await unwrap(
    client.from("exam_questions").delete().eq("exam_id", savedExam.id)
  );

  if (selectedQuestionIds && selectedQuestionIds.length > 0) {
    const links = selectedQuestionIds.map((qId, idx) => ({
      exam_id: savedExam.id,
      question_id: qId,
      question_order: idx + 1,
    }));
    await unwrap(client.from("exam_questions").insert(links));
  }

  return savedExam;
}

export async function deleteExam(examId) {
  const client = ensureClient();
  return unwrap(client.from("exams").delete().eq("id", examId));
}

export async function startStudentExamAttempt(examId, studentId) {
  const client = ensureClient();
  return unwrap(
    client
      .from("exam_attempts")
      .insert({
        exam_id: examId,
        student_id: studentId,
        status: "en_progreso",
        started_at: new Date().toISOString(),
      })
      .select()
      .single()
  );
}

export async function submitStudentExamAttempt(
  attemptId,
  answers,
  timedOut = false
) {
  const client = ensureClient();
  return unwrap(
    client
      .from("exam_attempts")
      .update({
        answers: answers || {},
        status: timedOut ? "tiempo_agotado" : "calificado",
      })
      .eq("id", attemptId)
      .select()
      .single()
  );
}

/**
 * Construye el ranking de estudiantes (mejor intento por estudiante) para un examen o global.
 */
export function buildExamLeaderboard(attempts, examId = "all") {
  const graded = (attempts || []).filter(
    (a) =>
      ["calificado", "tiempo_agotado"].includes(a.status) &&
      (examId === "all" || a.exam_id === examId)
  );

  const bestByStudent = new Map();
  for (const att of graded) {
    const key =
      examId === "all"
        ? `${att.student_id}`
        : `${att.student_id}:${att.exam_id}`;
    const currentBest = bestByStudent.get(key);
    if (!currentBest) {
      bestByStudent.set(key, {
        ...att,
        attemptsCount: 1,
      });
      continue;
    }

    currentBest.attemptsCount += 1;
    const isBetter =
      Number(att.score) > Number(currentBest.score) ||
      (Number(att.score) === Number(currentBest.score) &&
        Number(att.duration_seconds) < Number(currentBest.duration_seconds));

    if (isBetter) {
      bestByStudent.set(key, {
        ...att,
        attemptsCount: currentBest.attemptsCount,
      });
    }
  }

  return Array.from(bestByStudent.values())
    .sort((a, b) => {
      if (Number(b.score) !== Number(a.score)) {
        return Number(b.score) - Number(a.score);
      }
      if (Number(b.percentage) !== Number(a.percentage)) {
        return Number(b.percentage) - Number(a.percentage);
      }
      return Number(a.duration_seconds) - Number(b.duration_seconds);
    })
    .map((row, idx) => ({
      ...row,
      rank: idx + 1,
    }));
}

export function formatDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}m ${String(rem).padStart(2, "0")}s`;
}
