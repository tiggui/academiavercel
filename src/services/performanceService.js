import { supabase } from "../lib/supabaseClient";

export const GRADE_TYPE_OPTIONS = [
  { value: "practica", label: "Nota de práctica" },
  { value: "examen", label: "Nota de examen" },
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

export async function fetchPerformanceBundle(onlyStudentId = null) {
  const client = ensureClient();

  let gradesQuery = client
    .from("student_grades")
    .select(
      "*, students(id, student_code, full_name), academic_courses(id, code, name, academic_areas(name)), academic_sections(id, code, name), academic_periods(id, code, name)"
    )
    .order("evaluation_date", { ascending: false });

  let lmsQuery = client
    .from("lms_submissions")
    .select(
      "*, students(id, student_code, full_name), lms_assessments(id, title, assessment_type, max_score, section_id, course_id, academic_courses(id, name), academic_sections(id, name))"
    )
    .not("score", "is", null)
    .order("submitted_at", { ascending: false });

  let attemptsQuery = client
    .from("exam_attempts")
    .select(
      "*, students(id, student_code, full_name), exams(id, title, exam_type, section_id, course_id, academic_courses(id, name), academic_sections(id, name))"
    )
    .in("status", ["calificado", "tiempo_agotado"])
    .order("submitted_at", { ascending: false });

  if (onlyStudentId) {
    gradesQuery = gradesQuery.eq("student_id", onlyStudentId);
    lmsQuery = lmsQuery.eq("student_id", onlyStudentId);
    attemptsQuery = attemptsQuery.eq("student_id", onlyStudentId);
  }

  const [
    grades,
    lmsSubmissions,
    examAttempts,
    students,
    sections,
    courses,
    periods,
    enrollments,
  ] = await Promise.all([
    unwrap(gradesQuery),
    unwrap(lmsQuery),
    unwrap(attemptsQuery),
    onlyStudentId
      ? Promise.resolve([])
      : unwrap(
          client
            .from("students")
            .select("id, student_code, full_name, email, status")
            .order("full_name", { ascending: true })
        ),
    unwrap(
      client
        .from("academic_sections")
        .select("id, code, name, shift")
        .order("name", { ascending: true })
    ),
    unwrap(
      client
        .from("academic_courses")
        .select("id, code, name, academic_areas(name)")
        .order("name", { ascending: true })
    ),
    unwrap(
      client
        .from("academic_periods")
        .select("id, code, name, is_current")
        .order("start_date", { ascending: false })
    ),
    unwrap(
      client
        .from("student_enrollments")
        .select("student_id, section_id, enrollment_status, academic_sections(id, code, name)")
        .in("enrollment_status", ["preinscrito", "matriculado", "en_curso"])
    ),
  ]);

  return {
    grades,
    lmsSubmissions,
    examAttempts,
    students,
    sections,
    courses,
    periods,
    enrollments,
  };
}

export async function saveStudentGrade(payload, userId) {
  const client = ensureClient();
  const row = {
    student_id: payload.student_id,
    section_id: payload.section_id || null,
    course_id: payload.course_id,
    academic_period_id: payload.academic_period_id || null,
    grade_type: payload.grade_type,
    title: payload.title.trim(),
    topic: payload.topic?.trim() || null,
    evaluation_date:
      payload.evaluation_date || new Date().toISOString().slice(0, 10),
    score: Number(payload.score),
    max_score: Number(payload.max_score) || 20,
    weight: Number(payload.weight) || 1,
    observations: payload.observations?.trim() || null,
    recorded_by: userId || null,
  };

  if (payload.id) {
    return unwrap(
      client
        .from("student_grades")
        .update(row)
        .eq("id", payload.id)
        .select()
        .single()
    );
  }
  return unwrap(client.from("student_grades").insert(row).select().single());
}

export async function deleteStudentGrade(gradeId) {
  const client = ensureClient();
  return unwrap(client.from("student_grades").delete().eq("id", gradeId));
}

/**
 * Unifica notas manuales (student_grades), entregas calificadas del LMS y simulacros/exámenes
 * sobre una escala homogénea de 0 a 20 y porcentaje.
 */
export function normalizeUnifiedEvaluations({
  grades = [],
  lmsSubmissions = [],
  examAttempts = [],
  enrollments = [],
}) {
  const sectionByStudent = new Map();
  for (const enr of enrollments) {
    if (enr.section_id && !sectionByStudent.has(enr.student_id)) {
      sectionByStudent.set(enr.student_id, {
        id: enr.section_id,
        name: enr.academic_sections?.name || "",
      });
    }
  }

  const items = [];

  for (const g of grades) {
    const max = Number(g.max_score) || 20;
    const score = Number(g.score) || 0;
    const pct = max > 0 ? (score / max) * 100 : 0;
    const fallbackSec = sectionByStudent.get(g.student_id);

    items.push({
      id: `grade-${g.id}`,
      rawId: g.id,
      source: "registro_notas",
      student_id: g.student_id,
      student_name: g.students?.full_name || "Estudiante",
      student_code: g.students?.student_code || "—",
      section_id: g.section_id || fallbackSec?.id || null,
      section_name: g.academic_sections?.name || fallbackSec?.name || "Sin sección",
      course_id: g.course_id,
      course_name: g.academic_courses?.name || "Asignatura",
      grade_type: g.grade_type,
      title: g.title,
      topic: g.topic || "",
      date: g.evaluation_date,
      score,
      max_score: max,
      normalized20: Number(((pct / 100) * 20).toFixed(2)),
      percentage: Number(pct.toFixed(1)),
      weight: Number(g.weight) || 1,
    });
  }

  for (const sub of lmsSubmissions) {
    if (sub.score === null || sub.score === undefined) continue;
    const ass = sub.lms_assessments;
    if (!ass) continue;
    const max = Number(ass.max_score) || 20;
    const score = Number(sub.score) || 0;
    const pct = max > 0 ? (score / max) * 100 : 0;
    const fallbackSec = sectionByStudent.get(sub.student_id);

    items.push({
      id: `lms-${sub.id}`,
      rawId: sub.id,
      source: "lms",
      student_id: sub.student_id,
      student_name: sub.students?.full_name || "Estudiante",
      student_code: sub.students?.student_code || "—",
      section_id: ass.section_id || fallbackSec?.id || null,
      section_name: ass.academic_sections?.name || fallbackSec?.name || "Sin sección",
      course_id: ass.course_id || null,
      course_name: ass.academic_courses?.name || "Aula Virtual",
      grade_type: ass.assessment_type === "examen" ? "examen" : "practica",
      title: ass.title,
      topic: "",
      date: (sub.graded_at || sub.submitted_at || "").slice(0, 10),
      score,
      max_score: max,
      normalized20: Number(((pct / 100) * 20).toFixed(2)),
      percentage: Number(pct.toFixed(1)),
      weight: 1,
    });
  }

  for (const att of examAttempts) {
    const ex = att.exams;
    if (!ex) continue;
    const max = Number(att.max_possible_score) || 20;
    const score = Number(att.score) || 0;
    const pct = Number(att.percentage) || (max > 0 ? (score / max) * 100 : 0);
    const fallbackSec = sectionByStudent.get(att.student_id);

    items.push({
      id: `exam-${att.id}`,
      rawId: att.id,
      source: "simulacro",
      student_id: att.student_id,
      student_name: att.students?.full_name || "Estudiante",
      student_code: att.students?.student_code || "—",
      section_id: ex.section_id || fallbackSec?.id || null,
      section_name: ex.academic_sections?.name || fallbackSec?.name || "Sin sección",
      course_id: ex.course_id || null,
      course_name: ex.academic_courses?.name || "Multiasignatura",
      grade_type: "examen",
      title: `${ex.title} (#${att.attempt_number})`,
      topic: "",
      date: (att.submitted_at || att.started_at || "").slice(0, 10),
      score,
      max_score: max,
      normalized20: Number(((pct / 100) * 20).toFixed(2)),
      percentage: Number(pct.toFixed(1)),
      weight: 1,
    });
  }

  return items;
}

function weightedAverage20(list) {
  if (!list || list.length === 0) return null;
  const totalWeight = list.reduce((sum, i) => sum + (Number(i.weight) || 1), 0);
  if (totalWeight <= 0) return null;
  const sumWeighted = list.reduce(
    (sum, i) => sum + i.normalized20 * (Number(i.weight) || 1),
    0
  );
  return Number((sumWeighted / totalWeight).toFixed(2));
}

export function computeStudentRankings(
  unifiedItems,
  students = [],
  enrollments = [],
  sectionFilter = "all"
) {
  const byStudent = new Map();

  for (const st of students) {
    const enr = enrollments.find((e) => e.student_id === st.id);
    byStudent.set(st.id, {
      student_id: st.id,
      student_code: st.student_code || "—",
      full_name: st.full_name || "Estudiante",
      section_id: enr?.section_id || null,
      section_name: enr?.academic_sections?.name || "Sin sección",
      items: [],
    });
  }

  for (const item of unifiedItems) {
    if (!byStudent.has(item.student_id)) {
      byStudent.set(item.student_id, {
        student_id: item.student_id,
        student_code: item.student_code,
        full_name: item.student_name,
        section_id: item.section_id,
        section_name: item.section_name,
        items: [],
      });
    }
    const entry = byStudent.get(item.student_id);
    if (!entry.section_id && item.section_id) {
      entry.section_id = item.section_id;
      entry.section_name = item.section_name;
    }
    entry.items.push(item);
  }

  const rows = [];
  for (const entry of byStudent.values()) {
    if (sectionFilter !== "all" && entry.section_id !== sectionFilter) {
      continue;
    }
    if (entry.items.length === 0) continue;

    const practices = entry.items.filter((i) => i.grade_type === "practica");
    const exams = entry.items.filter((i) => i.grade_type === "examen");

    const practicesAvg = weightedAverage20(practices);
    const examsAvg = weightedAverage20(exams);
    const overallAvg = weightedAverage20(entry.items);

    rows.push({
      student_id: entry.student_id,
      student_code: entry.student_code,
      full_name: entry.full_name,
      section_id: entry.section_id,
      section_name: entry.section_name,
      practicesCount: practices.length,
      examsCount: exams.length,
      practicesAvg,
      examsAvg,
      overallAvg: overallAvg ?? 0,
      overallPercent:
        overallAvg !== null ? Math.round((overallAvg / 20) * 100) : 0,
    });
  }

  return rows
    .sort((a, b) => b.overallAvg - a.overallAvg)
    .map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export function computeSubjectPerformance(
  unifiedItems,
  examAttempts = [],
  studentIdFilter = "all"
) {
  const byCourse = new Map();

  for (const item of unifiedItems) {
    if (studentIdFilter !== "all" && item.student_id !== studentIdFilter) {
      continue;
    }
    if (!item.course_id) continue;

    if (!byCourse.has(item.course_id)) {
      byCourse.set(item.course_id, {
        course_id: item.course_id,
        course_name: item.course_name,
        gradesCount: 0,
        sumNormalized20: 0,
        questionsTotal: 0,
        questionsCorrect: 0,
      });
    }
    const row = byCourse.get(item.course_id);
    row.gradesCount += 1;
    row.sumNormalized20 += item.normalized20;
  }

  for (const att of examAttempts) {
    if (studentIdFilter !== "all" && att.student_id !== studentIdFilter) {
      continue;
    }
    for (const q of att.topic_breakdown || []) {
      if (!q.course_id) continue;
      if (!byCourse.has(q.course_id)) {
        byCourse.set(q.course_id, {
          course_id: q.course_id,
          course_name: q.course_name,
          gradesCount: 0,
          sumNormalized20: 0,
          questionsTotal: 0,
          questionsCorrect: 0,
        });
      }
      const row = byCourse.get(q.course_id);
      row.questionsTotal += 1;
      if (q.is_correct) row.questionsCorrect += 1;
    }
  }

  return Array.from(byCourse.values())
    .map((row) => {
      const avg20 =
        row.gradesCount > 0
          ? Number((row.sumNormalized20 / row.gradesCount).toFixed(2))
          : row.questionsTotal > 0
          ? Number(((row.questionsCorrect / row.questionsTotal) * 20).toFixed(2))
          : 0;
      const accuracyPercent =
        row.questionsTotal > 0
          ? Math.round((row.questionsCorrect / row.questionsTotal) * 100)
          : Math.round((avg20 / 20) * 100);

      return {
        ...row,
        avg20,
        accuracyPercent,
      };
    })
    .sort((a, b) => b.avg20 - a.avg20);
}

export function computeAcademicEvolution(unifiedItems, studentIdFilter = "all") {
  const filtered = unifiedItems
    .filter(
      (item) =>
        studentIdFilter === "all" || item.student_id === studentIdFilter
    )
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  let runningSum = 0;
  return filtered.map((item, idx) => {
    runningSum += item.normalized20;
    return {
      ...item,
      step: idx + 1,
      runningAvg20: Number((runningSum / (idx + 1)).toFixed(2)),
    };
  });
}

export function computeWeakTopics(
  unifiedItems,
  examAttempts = [],
  studentIdFilter = "all"
) {
  const byTopic = new Map();

  for (const att of examAttempts) {
    if (studentIdFilter !== "all" && att.student_id !== studentIdFilter) {
      continue;
    }
    for (const q of att.topic_breakdown || []) {
      if (!q.topic) continue;
      const key = `${q.course_name}::${q.topic}`;
      if (!byTopic.has(key)) {
        byTopic.set(key, {
          key,
          course_name: q.course_name || "Asignatura",
          topic: q.topic,
          total: 0,
          correct: 0,
          wrong: 0,
          blank: 0,
        });
      }
      const row = byTopic.get(key);
      row.total += 1;
      if (q.is_correct) row.correct += 1;
      else if (q.is_blank) row.blank += 1;
      else row.wrong += 1;
    }
  }

  for (const item of unifiedItems) {
    if (studentIdFilter !== "all" && item.student_id !== studentIdFilter) {
      continue;
    }
    if (!item.topic) continue;
    const key = `${item.course_name}::${item.topic}`;
    if (!byTopic.has(key)) {
      byTopic.set(key, {
        key,
        course_name: item.course_name,
        topic: item.topic,
        total: 0,
        correct: 0,
        wrong: 0,
        blank: 0,
        gradePctSum: 0,
        gradeCount: 0,
      });
    }
    const row = byTopic.get(key);
    row.gradePctSum = (row.gradePctSum || 0) + item.percentage;
    row.gradeCount = (row.gradeCount || 0) + 1;
  }

  return Array.from(byTopic.values())
    .map((row) => {
      const questionPct =
        row.total > 0 ? (row.correct / row.total) * 100 : null;
      const gradePct =
        row.gradeCount > 0 ? row.gradePctSum / row.gradeCount : null;

      const masteryPercent = Math.round(
        questionPct !== null && gradePct !== null
          ? (questionPct + gradePct) / 2
          : questionPct ?? gradePct ?? 0
      );

      let statusLabel = "Dominado";
      let statusLevel = "strong";
      if (masteryPercent < 65) {
        statusLabel = "Tema débil (Refuerzo)";
        statusLevel = "weak";
      } else if (masteryPercent < 80) {
        statusLabel = "En consolidación";
        statusLevel = "medium";
      }

      return {
        ...row,
        masteryPercent,
        statusLabel,
        statusLevel,
      };
    })
    .sort((a, b) => a.masteryPercent - b.masteryPercent);
}
