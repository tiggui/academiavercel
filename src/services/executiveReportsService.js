import { supabase } from "../lib/supabaseClient";
import {
  buildSectionAttendanceReport,
  buildTeacherAttendanceReport,
} from "./attendanceService";
import {
  computeStudentRankings,
  computeSubjectPerformance,
  normalizeUnifiedEvaluations,
} from "./performanceService";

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

export async function fetchExecutiveReportsBundle() {
  const client = ensureClient();

  const [
    students,
    enrollments,
    teachers,
    periods,
    cycles,
    sections,
    charges,
    payments,
    attendanceSessions,
    attendanceRecords,
    exams,
    examAttempts,
    grades,
    lmsSubmissions,
  ] = await Promise.all([
    unwrap(
      client
        .from("students")
        .select("id, student_code, full_name, status")
        .order("full_name", { ascending: true })
    ),
    unwrap(
      client
        .from("student_enrollments")
        .select(
          "id, student_id, cycle_id, academic_period_id, section_id, enrollment_status, tuition_status, academic_cycles(id, code, name), academic_periods(id, code, name), academic_sections(id, code, name)"
        )
    ),
    unwrap(
      client
        .from("teachers")
        .select(
          "id, teacher_code, full_name, specialty, status, max_weekly_hours, teacher_courses(id, weekly_hours, course_status)"
        )
    ),
    unwrap(
      client
        .from("academic_periods")
        .select("id, code, name, start_date, end_date, status, is_current")
        .order("start_date", { ascending: false })
    ),
    unwrap(
      client
        .from("academic_cycles")
        .select(
          "id, code, name, academic_period_id, cycle_type, start_date, end_date, status, academic_periods(id, code, name)"
        )
        .order("start_date", { ascending: false })
    ),
    unwrap(
      client
        .from("academic_sections")
        .select("id, code, name, cycle_id, shift, modality, max_capacity")
    ),
    unwrap(
      client
        .from("student_charges")
        .select(
          "id, charge_code, student_id, cycle_id, concept_type, title, due_date, net_amount, paid_amount, balance_amount, status, students(id, student_code, full_name), academic_cycles(id, code, name, academic_period_id)"
        )
        .order("due_date", { ascending: true })
    ),
    unwrap(
      client
        .from("payment_transactions")
        .select(
          "id, receipt_number, charge_id, student_id, amount, payment_method, payment_date, operation_status, student_charges(id, concept_type, cycle_id, academic_cycles(id, code, name, academic_period_id))"
        )
        .order("payment_date", { ascending: false })
    ),
    unwrap(
      client
        .from("attendance_sessions")
        .select(
          "id, section_id, teacher_id, teacher_attendance_status, teacher_late_minutes, session_date, academic_sections(id, code, name, cycle_id, shift), teachers(id, teacher_code, full_name)"
        )
    ),
    unwrap(
      client
        .from("student_attendance_records")
        .select(
          "id, attendance_session_id, student_id, status, late_minutes, attendance_sessions(id, section_id, session_date, academic_sections(id, code, name, cycle_id))"
        )
    ),
    unwrap(
      client
        .from("exams")
        .select(
          "id, title, exam_type, cycle_id, section_id, time_limit_minutes, academic_cycles(id, name)"
        )
        .order("created_at", { ascending: false })
    ),
    unwrap(
      client
        .from("exam_attempts")
        .select(
          "id, exam_id, student_id, attempt_number, score, max_possible_score, percentage, correct_count, wrong_count, blank_count, duration_seconds, status, submitted_at, started_at, topic_breakdown, students(id, student_code, full_name), exams(id, title, exam_type, cycle_id, section_id, course_id, academic_courses(id, name), academic_sections(id, name))"
        )
        .in("status", ["calificado", "tiempo_agotado"])
    ),
    unwrap(
      client
        .from("student_grades")
        .select(
          "*, students(id, student_code, full_name), academic_courses(id, code, name), academic_sections(id, code, name), academic_periods(id, code, name)"
        )
    ),
    unwrap(
      client
        .from("lms_submissions")
        .select(
          "*, students(id, student_code, full_name), lms_assessments(id, title, assessment_type, max_score, section_id, course_id, academic_courses(id, name), academic_sections(id, name))"
        )
        .not("score", "is", null)
    ),
  ]);

  return {
    students,
    enrollments,
    teachers,
    periods,
    cycles,
    sections,
    charges,
    payments,
    attendanceSessions,
    attendanceRecords,
    exams,
    examAttempts,
    grades,
    lmsSubmissions,
  };
}

function findPeriodForPayment(payment, periods) {
  const linkedPeriodId =
    payment.student_charges?.academic_cycles?.academic_period_id;
  if (linkedPeriodId) return linkedPeriodId;

  const payDate = (payment.payment_date || "").slice(0, 10);
  const byRange = periods.find(
    (p) => payDate >= p.start_date && payDate <= p.end_date
  );
  return byRange?.id || null;
}

function findPeriodForCharge(charge, periods) {
  const linkedPeriodId = charge.academic_cycles?.academic_period_id;
  if (linkedPeriodId) return linkedPeriodId;
  const byRange = periods.find(
    (p) => charge.due_date >= p.start_date && charge.due_date <= p.end_date
  );
  return byRange?.id || null;
}

export function buildExecutiveDashboardData(bundle, selectedPeriodId = "all") {
  const {
    students,
    enrollments,
    teachers,
    periods,
    cycles,
    sections,
    charges,
    payments,
    attendanceSessions,
    attendanceRecords,
    exams,
    examAttempts,
    grades,
    lmsSubmissions,
  } = bundle;

  const periodCycleIds = new Set(
    cycles
      .filter(
        (c) =>
          selectedPeriodId === "all" || c.academic_period_id === selectedPeriodId
      )
      .map((c) => c.id)
  );

  const filteredEnrollments = enrollments.filter((e) => {
    if (["retirado", "anulado"].includes(e.enrollment_status)) return false;
    if (selectedPeriodId === "all") return true;
    return (
      e.academic_period_id === selectedPeriodId ||
      (e.cycle_id && periodCycleIds.has(e.cycle_id))
    );
  });

  const enrolledStudentIds = new Set(
    filteredEnrollments.map((e) => e.student_id)
  );

  // Docentes
  const activeTeachers = teachers.filter((t) => t.status === "activo");
  const totalTeacherWeeklyHours = teachers.reduce((sum, t) => {
    const activeCourses = (t.teacher_courses || []).filter((c) =>
      ["programado", "activo"].includes(c.course_status)
    );
    return (
      sum +
      activeCourses.reduce((s, c) => s + (Number(c.weekly_hours) || 0), 0)
    );
  }, 0);

  // Ingresos por periodo
  const confirmedPayments = payments.filter(
    (p) => p.operation_status === "confirmado"
  );
  const periodIncomeRows = periods.map((period) => {
    const pPayments = confirmedPayments.filter(
      (p) => findPeriodForPayment(p, periods) === period.id
    );
    const pCharges = charges.filter(
      (c) =>
        ["pendiente", "parcial"].includes(c.status) &&
        findPeriodForCharge(c, periods) === period.id
    );
    return {
      period_id: period.id,
      code: period.code,
      name: period.name,
      is_current: period.is_current,
      status: period.status,
      collected: Number(
        pPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toFixed(2)
      ),
      operationsCount: pPayments.length,
      pendingDebt: Number(
        pCharges
          .reduce((s, c) => s + (Number(c.balance_amount) || 0), 0)
          .toFixed(2)
      ),
    };
  });

  const periodFilteredPayments =
    selectedPeriodId === "all"
      ? confirmedPayments
      : confirmedPayments.filter(
          (p) => findPeriodForPayment(p, periods) === selectedPeriodId
        );

  const totalIncome = Number(
    periodFilteredPayments
      .reduce((s, p) => s + (Number(p.amount) || 0), 0)
      .toFixed(2)
  );

  // Deudas pendientes
  const today = new Date().toISOString().slice(0, 10);
  const pendingCharges = charges.filter(
    (c) =>
      ["pendiente", "parcial"].includes(c.status) &&
      (selectedPeriodId === "all" ||
        findPeriodForCharge(c, periods) === selectedPeriodId)
  );
  const totalPendingDebt = Number(
    pendingCharges
      .reduce((s, c) => s + (Number(c.balance_amount) || 0), 0)
      .toFixed(2)
  );
  const overdueDebt = Number(
    pendingCharges
      .filter((c) => c.due_date < today)
      .reduce((s, c) => s + (Number(c.balance_amount) || 0), 0)
      .toFixed(2)
  );

  // Asistencia
  const attPresent = attendanceRecords.filter((r) =>
    ["presente", "tardanza", "justificada"].includes(r.status)
  ).length;
  const studentAttendancePercent =
    attendanceRecords.length > 0
      ? Math.round((attPresent / attendanceRecords.length) * 100)
      : 0;

  const sectionAttendance = buildSectionAttendanceReport(
    attendanceSessions,
    attendanceRecords
  );
  const teacherAttendance = buildTeacherAttendanceReport(attendanceSessions);

  // Promedios generales, mejores estudiantes y rendimiento por asignatura
  const unifiedItems = normalizeUnifiedEvaluations({
    grades,
    lmsSubmissions,
    examAttempts,
    enrollments,
  });

  const practices = unifiedItems.filter((i) => i.grade_type === "practica");
  const examsOnly = unifiedItems.filter((i) => i.grade_type === "examen");
  const avg20 = (list) =>
    list.length > 0
      ? Number(
          (
            list.reduce((sum, i) => sum + i.normalized20, 0) / list.length
          ).toFixed(2)
        )
      : 0;

  const overallAverage20 = avg20(unifiedItems);
  const practicesAverage20 = avg20(practices);
  const examsAverage20 = avg20(examsOnly);

  const topStudents = computeStudentRankings(
    unifiedItems,
    students,
    enrollments,
    "all"
  ).slice(0, 10);

  const subjectPerformance = computeSubjectPerformance(
    unifiedItems,
    examAttempts,
    "all"
  );

  // Resultados de simulacros y evaluaciones
  const simulacroResults = exams.map((ex) => {
    const attempts = examAttempts.filter((a) => a.exam_id === ex.id);
    const avgScore =
      attempts.length > 0
        ? Number(
            (
              attempts.reduce((s, a) => s + (Number(a.score) || 0), 0) /
              attempts.length
            ).toFixed(2)
          )
        : 0;
    const avgPercent =
      attempts.length > 0
        ? Math.round(
            attempts.reduce((s, a) => s + (Number(a.percentage) || 0), 0) /
              attempts.length
          )
        : 0;
    const bestAttempt = [...attempts].sort(
      (a, b) => Number(b.score) - Number(a.score)
    )[0];

    return {
      exam_id: ex.id,
      title: ex.title,
      exam_type: ex.exam_type,
      cycle_name: ex.academic_cycles?.name || "General",
      attemptsCount: attempts.length,
      avgScore,
      maxPossible: bestAttempt?.max_possible_score || 0,
      avgPercent,
      topStudent: bestAttempt?.students?.full_name || "—",
    };
  });

  // Comparación entre ciclos
  const cycleComparison = cycles.map((cycle) => {
    const cycleSections = sections.filter((s) => s.cycle_id === cycle.id);
    const cycleSectionIds = new Set(cycleSections.map((s) => s.id));

    const cycleEnrollments = enrollments.filter(
      (e) =>
        !["retirado", "anulado"].includes(e.enrollment_status) &&
        (e.cycle_id === cycle.id ||
          (e.section_id && cycleSectionIds.has(e.section_id)))
    );
    const cycleEnrolledStudents = new Set(
      cycleEnrollments.map((e) => e.student_id)
    ).size;

    const cycleIncome = confirmedPayments
      .filter((p) => p.student_charges?.cycle_id === cycle.id)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);

    const cycleDebt = charges
      .filter(
        (c) =>
          ["pendiente", "parcial"].includes(c.status) && c.cycle_id === cycle.id
      )
      .reduce((s, c) => s + (Number(c.balance_amount) || 0), 0);

    const cycleAttRecords = attendanceRecords.filter((r) =>
      cycleSectionIds.has(r.attendance_sessions?.section_id)
    );
    const cycleAttPresent = cycleAttRecords.filter((r) =>
      ["presente", "tardanza", "justificada"].includes(r.status)
    ).length;
    const cycleAttPercent =
      cycleAttRecords.length > 0
        ? Math.round((cycleAttPresent / cycleAttRecords.length) * 100)
        : 0;

    const cycleUnified = unifiedItems.filter(
      (i) => i.section_id && cycleSectionIds.has(i.section_id)
    );
    const cycleAvg20 = avg20(cycleUnified);

    const cycleExamAttempts = examAttempts.filter(
      (a) =>
        a.exams?.cycle_id === cycle.id ||
        (a.exams?.section_id && cycleSectionIds.has(a.exams.section_id))
    );
    const cycleSimPct =
      cycleExamAttempts.length > 0
        ? Math.round(
            cycleExamAttempts.reduce(
              (s, a) => s + (Number(a.percentage) || 0),
              0
            ) / cycleExamAttempts.length
          )
        : 0;

    return {
      cycle_id: cycle.id,
      code: cycle.code,
      name: cycle.name,
      status: cycle.status,
      period_code: cycle.academic_periods?.code || "—",
      enrolledStudents: cycleEnrolledStudents,
      sectionsCount: cycleSections.length,
      collectedIncome: Number(cycleIncome.toFixed(2)),
      pendingDebt: Number(cycleDebt.toFixed(2)),
      attendancePercent: cycleAttPercent,
      average20: cycleAvg20,
      simulacroAvgPercent: cycleSimPct,
    };
  });

  return {
    kpis: {
      totalStudentsRegistered: students.length,
      enrolledStudentsCount: enrolledStudentIds.size,
      activeEnrollmentsCount: filteredEnrollments.length,
      totalTeachers: teachers.length,
      activeTeachersCount: activeTeachers.length,
      totalTeacherWeeklyHours: Number(totalTeacherWeeklyHours.toFixed(1)),
      totalIncome,
      totalPendingDebt,
      overdueDebt,
      pendingChargesCount: pendingCharges.length,
      studentAttendancePercent,
      attendanceRecordsCount: attendanceRecords.length,
      overallAverage20,
      practicesAverage20,
      examsAverage20,
    },
    periodIncomeRows,
    pendingCharges: pendingCharges.slice(0, 15),
    sectionAttendance,
    teacherAttendance,
    topStudents,
    simulacroResults,
    subjectPerformance,
    cycleComparison,
  };
}
