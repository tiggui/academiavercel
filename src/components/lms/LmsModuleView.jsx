import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchLmsEducatorBundle } from "../../services/lmsService";
import LmsMaterialsTab from "./LmsMaterialsTab";
import LmsAssessmentsTab from "./LmsAssessmentsTab";
import LmsSubmissionsTab from "./LmsSubmissionsTab";
import VirtualClassesModuleView from "../virtual/VirtualClassesModuleView";

export default function LmsModuleView({
  currentUserId,
  defaultTeacherId = "",
}) {
  const [subTab, setSubTab] = useState("materials");
  const [bundle, setBundle] = useState({
    materials: [],
    assessments: [],
    submissions: [],
    sections: [],
    courses: [],
    teachers: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchLmsEducatorBundle();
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

  const metrics = useMemo(() => {
    const pendingGrading = bundle.submissions.filter(
      (s) => s.submission_status === "entregado"
    ).length;

    return {
      materialsCount: bundle.materials.length,
      assessmentsCount: bundle.assessments.length,
      submissionsCount: bundle.submissions.length,
      pendingGrading,
    };
  }, [bundle]);

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Materiales educativos</span>
          <strong className="kpi-value">{metrics.materialsCount}</strong>
          <span className="kpi-meta">PDF, presentaciones y videos</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Evaluaciones y tareas</span>
          <strong className="kpi-value">{metrics.assessmentsCount}</strong>
          <span className="kpi-meta">Tareas, cuestionarios y exámenes</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Entregas recibidas</span>
          <strong className="kpi-value">{metrics.submissionsCount}</strong>
          <span className="kpi-meta">Trabajos y evaluaciones enviadas</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Por calificar</span>
          <strong className="kpi-value">{metrics.pendingGrading}</strong>
          <span className="kpi-meta">Pendientes de revisión docente</span>
        </article>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "materials" ? "is-active" : ""}`}
          onClick={() => setSubTab("materials")}
        >
          Materiales (PDF, Presentaciones, Videos) ({bundle.materials.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${
            subTab === "assessments" ? "is-active" : ""
          }`}
          onClick={() => setSubTab("assessments")}
        >
          Tareas, Cuestionarios y Exámenes ({bundle.assessments.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${
            subTab === "submissions" ? "is-active" : ""
          }`}
          onClick={() => setSubTab("submissions")}
        >
          Entregas y Calificaciones ({bundle.submissions.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "virtual" ? "is-active" : ""}`}
          onClick={() => setSubTab("virtual")}
        >
          Clases virtuales (Meet / Zoom)
        </button>
      </div>

      {loading ? (
        <div className="panel panel-state">Cargando Aula Virtual (LMS)...</div>
      ) : (
        <>
          {subTab === "materials" && (
            <LmsMaterialsTab
              materials={bundle.materials}
              sections={bundle.sections}
              courses={bundle.courses}
              teachers={bundle.teachers}
              currentUserId={currentUserId}
              defaultTeacherId={defaultTeacherId}
              onReload={loadAll}
            />
          )}

          {subTab === "assessments" && (
            <LmsAssessmentsTab
              assessments={bundle.assessments}
              sections={bundle.sections}
              courses={bundle.courses}
              teachers={bundle.teachers}
              currentUserId={currentUserId}
              defaultTeacherId={defaultTeacherId}
              onReload={loadAll}
            />
          )}

          {subTab === "submissions" && (
            <LmsSubmissionsTab
              submissions={bundle.submissions}
              assessments={bundle.assessments}
              currentUserId={currentUserId}
              onReload={loadAll}
            />
          )}

          {subTab === "virtual" && (
            <VirtualClassesModuleView
              currentUserId={currentUserId}
              defaultTeacherId={defaultTeacherId}
            />
          )}
        </>
      )}
    </div>
  );
}
