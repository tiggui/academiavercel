import { useMemo } from "react";
import {
  computeAcademicEvolution,
  computeSubjectPerformance,
  computeWeakTopics,
} from "../../services/performanceService";

export default function AcademicAnalyticsTab({
  unifiedItems,
  examAttempts,
  students = [],
  selectedStudentId = "all",
  onSelectStudent,
  hideStudentSelector = false,
}) {
  const subjectRows = useMemo(
    () =>
      computeSubjectPerformance(unifiedItems, examAttempts, selectedStudentId),
    [unifiedItems, examAttempts, selectedStudentId]
  );

  const evolution = useMemo(
    () => computeAcademicEvolution(unifiedItems, selectedStudentId),
    [unifiedItems, selectedStudentId]
  );

  const weakTopics = useMemo(
    () => computeWeakTopics(unifiedItems, examAttempts, selectedStudentId),
    [unifiedItems, examAttempts, selectedStudentId]
  );

  const weakOnlyCount = weakTopics.filter((t) => t.statusLevel === "weak").length;

  return (
    <div className="admin-stack">
      {!hideStudentSelector && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Rendimiento individual o global</h3>
              <p className="subtitle">
                Selecciona un estudiante para analizar su evolución, dominio por asignatura y temas débiles.
              </p>
            </div>
            <select
              className="inline-select"
              style={{ width: "auto", minWidth: 260 }}
              value={selectedStudentId}
              onChange={(e) => onSelectStudent(e.target.value)}
            >
              <option value="all">Vista consolidada (todos los estudiantes)</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.student_code})
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Rendimiento por asignatura</h3>
              <p className="subtitle">
                Promedio normalizado (0–20) y precisión en preguntas.
              </p>
            </div>
          </div>

          <div className="breakdown-list">
            {subjectRows.map((sub) => (
              <div key={sub.course_id} className="subject-bar-card">
                <div className="subject-bar-head">
                  <strong>{sub.course_name}</strong>
                  <span>
                    <strong>{sub.avg20} / 20</strong> ({sub.accuracyPercent}%)
                  </span>
                </div>
                <div className="workload-bar-track">
                  <div
                    className={`workload-bar-fill ${
                      sub.accuracyPercent < 65 ? "is-over" : ""
                    }`}
                    style={{ width: `${Math.min(100, sub.accuracyPercent)}%` }}
                  />
                </div>
                <div className="cell-sub">
                  {sub.gradesCount} evaluaciones
                  {sub.questionsTotal > 0
                    ? ` · ${sub.questionsCorrect}/${sub.questionsTotal} preguntas correctas`
                    : ""}
                </div>
              </div>
            ))}
            {subjectRows.length === 0 && (
              <p className="subtitle">
                Aún no hay evaluaciones por asignatura para mostrar.
              </p>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Evolución académica</h3>
              <p className="subtitle">
                Progresión cronológica de calificaciones y promedio acumulado.
              </p>
            </div>
          </div>

          {evolution.length === 0 ? (
            <p className="subtitle">
              No hay evaluaciones registradas para graficar evolución.
            </p>
          ) : (
            <div className="evolution-list">
              {evolution.map((pt) => (
                <div key={pt.id} className="evolution-row">
                  <div className="evolution-meta">
                    <span className="muted-inline">{pt.date}</span>
                    <strong>{pt.title}</strong>
                    <span className="cell-sub">
                      {pt.course_name} · Prom. acumulado: {pt.runningAvg20}/20
                    </span>
                  </div>
                  <div className="evolution-bar-wrap">
                    <div className="workload-bar-track">
                      <div
                        className={`workload-bar-fill ${
                          pt.percentage < 55 ? "is-over" : ""
                        }`}
                        style={{ width: `${Math.min(100, pt.percentage)}%` }}
                      />
                    </div>
                    <strong>{pt.normalized20}/20</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Identificación de temas débiles</h3>
            <p className="subtitle">
              Temas priorizados de menor a mayor dominio según respuestas en simulacros y notas por tema.
            </p>
          </div>
          <span
            className={`badge ${
              weakOnlyCount > 0 ? "badge-suspended" : "badge-active"
            }`}
          >
            {weakOnlyCount} temas débiles (&lt; 65%)
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Asignatura</th>
                <th>Tema</th>
                <th>Desempeño en preguntas</th>
                <th>Nivel de dominio</th>
                <th>Diagnóstico</th>
              </tr>
            </thead>
            <tbody>
              {weakTopics.map((topic) => (
                <tr key={topic.key}>
                  <td>
                    <strong>{topic.course_name}</strong>
                  </td>
                  <td>{topic.topic}</td>
                  <td>
                    {topic.total > 0
                      ? `${topic.correct} ✓ / ${topic.wrong} ✕ / ${topic.blank} ○ (de ${topic.total})`
                      : `${topic.gradeCount} evaluaciones`}
                  </td>
                  <td>
                    <strong>{topic.masteryPercent}%</strong>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        topic.statusLevel === "weak"
                          ? "badge-suspended"
                          : topic.statusLevel === "medium"
                          ? "badge-current"
                          : "badge-active"
                      }`}
                    >
                      {topic.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
              {weakTopics.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    Rinde simulacros o registra notas con tema para detectar temas débiles.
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
