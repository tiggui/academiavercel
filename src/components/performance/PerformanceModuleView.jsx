import { useCallback, useEffect, useMemo, useState } from "react";
import {
  computeWeakTopics,
  fetchPerformanceBundle,
  normalizeUnifiedEvaluations,
} from "../../services/performanceService";
import GradesBookTab from "./GradesBookTab";
import SectionRankingTab from "./SectionRankingTab";
import AcademicAnalyticsTab from "./AcademicAnalyticsTab";

export default function PerformanceModuleView({ currentUserId }) {
  const [subTab, setSubTab] = useState("grades");
  const [selectedStudentId, setSelectedStudentId] = useState("all");
  const [bundle, setBundle] = useState({
    grades: [],
    lmsSubmissions: [],
    examAttempts: [],
    students: [],
    sections: [],
    courses: [],
    periods: [],
    enrollments: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchPerformanceBundle();
      setBundle(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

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

    const weakCount = computeWeakTopics(
      unifiedItems,
      bundle.examAttempts,
      "all"
    ).filter((t) => t.statusLevel === "weak").length;

    return {
      overallAvg: avg(unifiedItems),
      practicesAvg: avg(practices),
      examsAvg: avg(exams),
      weakCount,
    };
  }, [unifiedItems, bundle.examAttempts]);

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Promedio general (0–20)</span>
          <strong className="kpi-value">{metrics.overallAvg}</strong>
          <span className="kpi-meta">{unifiedItems.length} evaluaciones</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Promedio de prácticas</span>
          <strong className="kpi-value">{metrics.practicesAvg}</strong>
          <span className="kpi-meta">Prácticas y tareas calificadas</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Promedio de exámenes</span>
          <strong className="kpi-value">{metrics.examsAvg}</strong>
          <span className="kpi-meta">Exámenes y simulacros</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Temas débiles detectados</span>
          <strong className="kpi-value">{metrics.weakCount}</strong>
          <span className="kpi-meta">Dominio menor al 65%</span>
        </article>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "grades" ? "is-active" : ""}`}
          onClick={() => setSubTab("grades")}
        >
          Notas de prácticas y exámenes ({unifiedItems.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "ranking" ? "is-active" : ""}`}
          onClick={() => setSubTab("ranking")}
        >
          Promedios y ranking por sección
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "analytics" ? "is-active" : ""}`}
          onClick={() => setSubTab("analytics")}
        >
          Rendimiento, evolución y temas débiles
        </button>
      </div>

      {loading ? (
        <div className="panel panel-state">
          Cargando calificaciones y analítica académica...
        </div>
      ) : (
        <>
          {subTab === "grades" && (
            <GradesBookTab
              unifiedItems={unifiedItems}
              rawGrades={bundle.grades}
              students={bundle.students}
              sections={bundle.sections}
              courses={bundle.courses}
              periods={bundle.periods}
              currentUserId={currentUserId}
              onReload={loadAll}
            />
          )}

          {subTab === "ranking" && (
            <SectionRankingTab
              unifiedItems={unifiedItems}
              students={bundle.students}
              enrollments={bundle.enrollments}
              sections={bundle.sections}
              onInspectStudent={(studentId) => {
                setSelectedStudentId(studentId);
                setSubTab("analytics");
              }}
            />
          )}

          {subTab === "analytics" && (
            <AcademicAnalyticsTab
              unifiedItems={unifiedItems}
              examAttempts={bundle.examAttempts}
              students={bundle.students}
              selectedStudentId={selectedStudentId}
              onSelectStudent={setSelectedStudentId}
            />
          )}
        </>
      )}
    </div>
  );
}
