import { useMemo, useState } from "react";
import {
  buildExamLeaderboard,
  formatDuration,
} from "../../services/examBankService";

export default function ExamResultsRankingTab({ exams, attempts }) {
  const [selectedExamId, setSelectedExamId] = useState(
    exams[0]?.id || "all"
  );

  const leaderboard = useMemo(
    () => buildExamLeaderboard(attempts, selectedExamId),
    [attempts, selectedExamId]
  );

  const filteredAttempts = useMemo(() => {
    return attempts.filter(
      (a) => selectedExamId === "all" || a.exam_id === selectedExamId
    );
  }, [attempts, selectedExamId]);

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Ranking de estudiantes</h3>
            <p className="subtitle">
              Clasificación por mayor puntaje obtenido y menor tiempo empleado.
            </p>
          </div>
          <select
            className="inline-select"
            style={{ width: "auto", minWidth: 240 }}
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
          >
            <option value="all">Ranking global (mejor intento)</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title}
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
                <th>Examen</th>
                <th>Aciertos / Err. / Bl.</th>
                <th>Puntaje</th>
                <th>Porcentaje</th>
                <th>Tiempo</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((row) => (
                <tr key={`${row.student_id}-${row.exam_id}`}>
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
                    <strong>{row.students?.full_name || "Estudiante"}</strong>
                    <div className="cell-sub">
                      <code>{row.students?.student_code}</code>
                    </div>
                  </td>
                  <td>{row.exams?.title || "Simulacro"}</td>
                  <td>
                    {row.correct_count} ✓ / {row.wrong_count} ✕ /{" "}
                    {row.blank_count} ○
                  </td>
                  <td>
                    <strong>
                      {row.score} / {row.max_possible_score}
                    </strong>
                  </td>
                  <td>{row.percentage}%</td>
                  <td>{formatDuration(row.duration_seconds)}</td>
                </tr>
              ))}
              {leaderboard.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    Aún no hay intentos calificados para generar el ranking.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Historial de resultados</h3>
            <p className="subtitle">
              Todos los intentos registrados con calificación automática.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Estudiante</th>
                <th>Examen / Intento</th>
                <th>Puntaje</th>
                <th>Estado</th>
                <th>Tiempo</th>
              </tr>
            </thead>
            <tbody>
              {filteredAttempts.map((att) => (
                <tr key={att.id}>
                  <td>
                    {att.submitted_at
                      ? new Date(att.submitted_at).toLocaleString("es-CO")
                      : new Date(att.started_at).toLocaleString("es-CO")}
                  </td>
                  <td>
                    <strong>{att.students?.full_name}</strong>
                    <div className="cell-sub">
                      <code>{att.students?.student_code}</code>
                    </div>
                  </td>
                  <td>
                    <div>{att.exams?.title}</div>
                    <div className="cell-sub">
                      Intento #{att.attempt_number}
                    </div>
                  </td>
                  <td>
                    <strong>
                      {att.score} / {att.max_possible_score}
                    </strong>{" "}
                    ({att.percentage}%)
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        att.status === "calificado"
                          ? "badge-active"
                          : att.status === "tiempo_agotado"
                          ? "badge-current"
                          : "badge-planned"
                      }`}
                    >
                      {att.status}
                    </span>
                  </td>
                  <td>{formatDuration(att.duration_seconds)}</td>
                </tr>
              ))}
              {filteredAttempts.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No hay historial de intentos todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
