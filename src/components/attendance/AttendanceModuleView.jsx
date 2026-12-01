import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchAttendanceModuleBundle } from "../../services/attendanceService";
import SchedulesClassroomsTab from "./SchedulesClassroomsTab";
import RollCallTab from "./RollCallTab";
import JustificationsTab from "./JustificationsTab";
import AttendanceReportsTab from "./AttendanceReportsTab";

export default function AttendanceModuleView({ currentUserId }) {
  const [subTab, setSubTab] = useState("rollcall");
  const [bundle, setBundle] = useState({
    schedules: [],
    sections: [],
    courses: [],
    teachers: [],
    classrooms: [],
    enrollments: [],
    sessions: [],
    records: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAttendanceModuleBundle();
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
    const tardanzas = bundle.records.filter((r) => r.status === "tardanza").length;
    const faltas = bundle.records.filter((r) => r.status === "falta").length;
    const justificadas = bundle.records.filter(
      (r) => r.status === "justificada"
    ).length;

    return {
      scheduledClasses: bundle.schedules.length,
      sessionsCount: bundle.sessions.length,
      tardanzas,
      faltas,
      justificadas,
    };
  }, [bundle]);

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Clases y aulas</span>
          <strong className="kpi-value">{metrics.scheduledClasses}</strong>
          <span className="kpi-meta">Bloques horarios activos</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Sesiones registradas</span>
          <strong className="kpi-value">{metrics.sessionsCount}</strong>
          <span className="kpi-meta">Listas de asistencia tomadas</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Tardanzas acumuladas</span>
          <strong className="kpi-value">{metrics.tardanzas}</strong>
          <span className="kpi-meta">Con control de minutos</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Inasistencias / Justificadas</span>
          <strong className="kpi-value">
            {metrics.faltas} / {metrics.justificadas}
          </strong>
          <span className="kpi-meta">Faltas vs justificadas</span>
        </article>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "rollcall" ? "is-active" : ""}`}
          onClick={() => setSubTab("rollcall")}
        >
          Registro de asistencia y tardanzas ({bundle.sessions.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "schedules" ? "is-active" : ""}`}
          onClick={() => setSubTab("schedules")}
        >
          Horarios y asignación de aulas ({bundle.schedules.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${
            subTab === "justifications" ? "is-active" : ""
          }`}
          onClick={() => setSubTab("justifications")}
        >
          Justificación de inasistencias
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "reports" ? "is-active" : ""}`}
          onClick={() => setSubTab("reports")}
        >
          Reportes (estudiante, docente, sección)
        </button>
      </div>

      {loading ? (
        <div className="panel panel-state">
          Cargando módulo de horarios y asistencia...
        </div>
      ) : (
        <>
          {subTab === "rollcall" && (
            <RollCallTab
              sessions={bundle.sessions}
              records={bundle.records}
              schedules={bundle.schedules}
              sections={bundle.sections}
              courses={bundle.courses}
              teachers={bundle.teachers}
              classrooms={bundle.classrooms}
              enrollments={bundle.enrollments}
              currentUserId={currentUserId}
              onReload={loadAll}
            />
          )}

          {subTab === "schedules" && (
            <SchedulesClassroomsTab
              schedules={bundle.schedules}
              sections={bundle.sections}
              courses={bundle.courses}
              teachers={bundle.teachers}
              classrooms={bundle.classrooms}
              onReload={loadAll}
            />
          )}

          {subTab === "justifications" && (
            <JustificationsTab
              records={bundle.records}
              currentUserId={currentUserId}
              onReload={loadAll}
            />
          )}

          {subTab === "reports" && (
            <AttendanceReportsTab
              sessions={bundle.sessions}
              records={bundle.records}
              sections={bundle.sections}
            />
          )}
        </>
      )}
    </div>
  );
}
