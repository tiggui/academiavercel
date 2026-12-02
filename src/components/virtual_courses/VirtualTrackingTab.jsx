import { useMemo, useState } from "react";

export default function VirtualTrackingTab({ enrollments, courses, certificates }) {
  const [courseFilter, setCourseFilter] = useState("all");

  const activeRows = useMemo(() => {
    return enrollments.filter((e) => {
      const matchCourse = courseFilter === "all" || e.course_id === courseFilter;
      return matchCourse && e.access_granted;
    });
  }, [enrollments, courseFilter]);

  const stats = useMemo(() => {
    const total = activeRows.length;
    const completed = activeRows.filter(
      (r) => r.status === "completada" || r.progress_pct >= 100
    ).length;
    const avgProgress =
      total > 0
        ? Math.round(
            activeRows.reduce((acc, r) => acc + Number(r.progress_pct || 0), 0) /
              total
          )
        : 0;
    return { total, completed, avgProgress };
  }, [activeRows]);

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Estudiantes activos en aula</span>
          <strong className="kpi-value">{stats.total}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Avance promedio</span>
          <strong className="kpi-value">{stats.avgProgress}%</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Cursos completados</span>
          <strong className="kpi-value">{stats.completed}</strong>
        </article>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Seguimiento de avance y progreso</h3>
            <p className="subtitle">
              Monitorea lecciones completadas, nota promedio y cumplimiento de
              requisitos por estudiante.
            </p>
          </div>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
          >
            <option value="all">Todos los cursos virtuales</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Estudiante</th>
                <th>Curso virtual</th>
                <th>Lecciones</th>
                <th>Progreso (%)</th>
                <th>Nota promedio</th>
                <th>Última actividad</th>
                <th>Estado / Certificado</th>
              </tr>
            </thead>
            <tbody>
              {activeRows.map((row) => {
                const course = row.virtual_courses;
                const minPct = course?.min_completion_pct ?? 80;
                const minScore = course?.min_passing_score ?? 11;
                const scoreOk =
                  row.final_score === null ||
                  row.final_score === undefined ||
                  Number(row.final_score) >= Number(minScore);
                const eligible =
                  Number(row.progress_pct || 0) >= Number(minPct) && scoreOk;
                const hasCert = certificates.some(
                  (c) => c.enrollment_id === row.id && c.status === "emitido"
                );

                return (
                  <tr key={row.id}>
                    <td>
                      <div>{row.students?.full_name || "Estudiante"}</div>
                      <small className="subtitle">{row.enrollment_code}</small>
                    </td>
                    <td>{course?.title}</td>
                    <td>
                      {row.completed_lessons_count} / {row.total_lessons_count}
                    </td>
                    <td>
                      <div className="progress-cell">
                        <div className="progress-bar-track">
                          <div
                            className="progress-bar-fill"
                            style={{ width: `${row.progress_pct || 0}%` }}
                          />
                        </div>
                        <strong>{row.progress_pct || 0}%</strong>
                      </div>
                    </td>
                    <td>
                      {row.final_score !== null && row.final_score !== undefined
                        ? `${Number(row.final_score).toFixed(2)} / 20`
                        : "Sin notas"}
                    </td>
                    <td>
                      {row.last_activity_at
                        ? new Date(row.last_activity_at).toLocaleDateString(
                            "es-PE"
                          )
                        : "Sin actividad"}
                    </td>
                    <td>
                      {hasCert ? (
                        <span className="badge badge-active">Certificado</span>
                      ) : eligible ? (
                        <span className="badge badge-active">
                          Apto para certificado
                        </span>
                      ) : (
                        <span className="badge badge-pending">En progreso</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {activeRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    No hay estudiantes con acceso habilitado todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
