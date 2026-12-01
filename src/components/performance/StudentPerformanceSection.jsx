import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchPerformanceBundle,
  normalizeUnifiedEvaluations,
} from "../../services/performanceService";
import AcademicAnalyticsTab from "./AcademicAnalyticsTab";

export default function StudentPerformanceSection({ studentId }) {
  const [bundle, setBundle] = useState({
    grades: [],
    lmsSubmissions: [],
    examAttempts: [],
    enrollments: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchPerformanceBundle(studentId);
      setBundle(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const unifiedItems = useMemo(
    () =>
      normalizeUnifiedEvaluations({
        grades: bundle.grades,
        lmsSubmissions: bundle.lmsSubmissions,
        examAttempts: bundle.examAttempts,
        enrollments: bundle.enrollments,
      }),
    [bundle]
  );

  const metrics = useMemo(() => {
    const practices = unifiedItems.filter((i) => i.grade_type === "practica");
    const exams = unifiedItems.filter((i) => i.grade_type === "examen");
    const avg = (list) =>
      list.length > 0
        ? (
            list.reduce((sum, i) => sum + i.normalized20, 0) / list.length
          ).toFixed(2)
        : "—";

    return {
      overallAvg: avg(unifiedItems),
      practicesAvg: avg(practices),
      examsAvg: avg(exams),
      count: unifiedItems.length,
    };
  }, [unifiedItems]);

  if (loading) {
    return (
      <div className="panel panel-state">
        Cargando mis calificaciones y rendimiento...
      </div>
    );
  }

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}

      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Mi promedio general</span>
          <strong className="kpi-value">{metrics.overallAvg} / 20</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Promedio prácticas</span>
          <strong className="kpi-value">{metrics.practicesAvg} / 20</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Promedio exámenes</span>
          <strong className="kpi-value">{metrics.examsAvg} / 20</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Evaluaciones calificadas</span>
          <strong className="kpi-value">{metrics.count}</strong>
        </article>
      </div>

      <AcademicAnalyticsTab
        unifiedItems={unifiedItems}
        examAttempts={bundle.examAttempts}
        selectedStudentId={studentId}
        hideStudentSelector
      />
    </div>
  );
}
