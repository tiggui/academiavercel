import { useMemo, useState } from "react";
import { computeStudentRankings } from "../../services/performanceService";

export default function SectionRankingTab({
  unifiedItems,
  students,
  enrollments,
  sections,
  onInspectStudent,
}) {
  const [sectionFilter, setSectionFilter] = useState("all");

  const rankingRows = useMemo(
    () =>
      computeStudentRankings(
        unifiedItems,
        students,
        enrollments,
        sectionFilter
      ),
    [unifiedItems, students, enrollments, sectionFilter]
  );

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Promedios y ranking por sección</h3>
          <p className="subtitle">
            Ordenado por promedio ponderado general (prácticas + exámenes + simulacros).
          </p>
        </div>

        <select
          className="inline-select"
          style={{ width: "auto", minWidth: 220 }}
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
        >
          <option value="all">Todas las secciones</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.shift})
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Puesto</th>
              <th>Estudiante</th>
              <th>Sección</th>
              <th>Prom. Prácticas</th>
              <th>Prom. Exámenes</th>
              <th>Promedio General</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            {rankingRows.map((row) => (
              <tr key={row.student_id}>
                <td>
                  <span
                    className={`badge ${
                      row.rank === 1
                        ? "badge-current"
                        : row.rank <= 3
                        ? "badge-active"
                        : "badge-planned"
                    }`}
                  >
                    #{row.rank}
                  </span>
                </td>
                <td>
                  <strong>{row.full_name}</strong>
                  <div className="cell-sub">
                    <code>{row.student_code}</code>
                  </div>
                </td>
                <td>{row.section_name}</td>
                <td>
                  {row.practicesAvg !== null
                    ? `${row.practicesAvg} / 20 (${row.practicesCount})`
                    : "—"}
                </td>
                <td>
                  {row.examsAvg !== null
                    ? `${row.examsAvg} / 20 (${row.examsCount})`
                    : "—"}
                </td>
                <td>
                  <strong>{row.overallAvg} / 20</strong>{" "}
                  <span className="muted-inline">({row.overallPercent}%)</span>
                </td>
                <td>
                  {onInspectStudent && (
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() => onInspectStudent(row.student_id)}
                    >
                      Ver rendimiento
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {rankingRows.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-cell">
                  No hay calificaciones registradas para generar el ranking de esta sección.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
