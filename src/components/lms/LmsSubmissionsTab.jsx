import { useMemo, useState } from "react";
import {
  SUBMISSION_STATUS_OPTIONS,
  gradeLmsSubmission,
} from "../../services/lmsService";

export default function LmsSubmissionsTab({
  submissions,
  assessments,
  currentUserId,
  onReload,
}) {
  const [assessmentFilter, setAssessmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [gradeModal, setGradeModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filtered = useMemo(() => {
    return submissions.filter((s) => {
      const matchAss =
        assessmentFilter === "all" || s.assessment_id === assessmentFilter;
      const matchStatus =
        statusFilter === "all" || s.submission_status === statusFilter;
      return matchAss && matchStatus;
    });
  }, [submissions, assessmentFilter, statusFilter]);

  async function handleSaveGrade(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (
      gradeModal.score !== "" &&
      (Number(gradeModal.score) < 0 ||
        Number(gradeModal.score) > Number(gradeModal.maxScore || 100))
    ) {
      setError(
        `La calificación debe estar entre 0 y ${gradeModal.maxScore}.`
      );
      return;
    }

    setSaving(true);
    try {
      await gradeLmsSubmission(gradeModal.id, {
        score: gradeModal.score,
        teacher_feedback: gradeModal.teacher_feedback,
        submission_status: gradeModal.submission_status,
        gradedBy: currentUserId,
      });
      setGradeModal(null);
      await onReload();
      setFeedback("Calificación y comentarios guardados.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Entregas, calificaciones y comentarios del docente</h3>
          <p className="subtitle">
            Revisa trabajos entregados, asigna notas y deja retroalimentación personalizada.
          </p>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-filters">
          <select
            value={assessmentFilter}
            onChange={(e) => setAssessmentFilter(e.target.value)}
          >
            <option value="all">Todas las actividades</option>
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.assessment_type})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Todos los estados</option>
            {SUBMISSION_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Estudiante</th>
              <th>Actividad</th>
              <th>Entrega</th>
              <th>Calificación</th>
              <th>Comentarios del docente</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((sub) => (
              <tr key={sub.id}>
                <td>
                  <strong>{sub.students?.full_name || "Estudiante"}</strong>
                  <div className="cell-sub">
                    <code>{sub.students?.student_code}</code>
                  </div>
                </td>
                <td>
                  <strong>{sub.lms_assessments?.title}</strong>
                  <div className="cell-sub">
                    {sub.lms_assessments?.assessment_type} ·{" "}
                    {new Date(sub.submitted_at).toLocaleString("es-CO")}
                  </div>
                </td>
                <td>
                  {sub.submission_text && (
                    <div className="cell-sub">{sub.submission_text}</div>
                  )}
                  {sub.attachment_url && (
                    <a
                      href={sub.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-link"
                    >
                      {sub.attachment_name || "Ver archivo adjunto"}
                    </a>
                  )}
                  {!sub.submission_text && !sub.attachment_url && (
                    <span className="cell-sub">Evaluación en línea</span>
                  )}
                </td>
                <td>
                  <strong>
                    {sub.score !== null && sub.score !== undefined
                      ? `${sub.score} / ${sub.lms_assessments?.max_score ?? 20}`
                      : "Sin calificar"}
                  </strong>
                </td>
                <td>{sub.teacher_feedback || "—"}</td>
                <td>
                  <span
                    className={`badge ${
                      sub.submission_status === "calificado"
                        ? "badge-active"
                        : sub.submission_status === "devuelto"
                        ? "badge-current"
                        : "badge-planned"
                    }`}
                  >
                    {SUBMISSION_STATUS_OPTIONS.find(
                      (o) => o.value === sub.submission_status
                    )?.label || sub.submission_status}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() =>
                      setGradeModal({
                        id: sub.id,
                        studentName: sub.students?.full_name,
                        assessmentTitle: sub.lms_assessments?.title,
                        maxScore: sub.lms_assessments?.max_score ?? 20,
                        submissionText: sub.submission_text || "",
                        attachmentUrl: sub.attachment_url || "",
                        score: sub.score ?? "",
                        teacher_feedback: sub.teacher_feedback || "",
                        submission_status:
                          sub.submission_status === "entregado"
                            ? "calificado"
                            : sub.submission_status,
                      })
                    }
                  >
                    Calificar
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-cell">
                  No hay entregas registradas todavía.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {gradeModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <div>
                <h3>Calificar y comentar entrega</h3>
                <p className="subtitle">
                  {gradeModal.studentName} · {gradeModal.assessmentTitle}
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setGradeModal(null)}
              >
                Cerrar
              </button>
            </header>

            {(gradeModal.submissionText || gradeModal.attachmentUrl) && (
              <div className="alert alert-info">
                {gradeModal.submissionText && (
                  <p style={{ margin: "0 0 0.4rem" }}>
                    {gradeModal.submissionText}
                  </p>
                )}
                {gradeModal.attachmentUrl && (
                  <a
                    href={gradeModal.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-link"
                  >
                    Abrir archivo entregado
                  </a>
                )}
              </div>
            )}

            <form className="registration-form" onSubmit={handleSaveGrade}>
              <div className="field-row">
                <div className="field">
                  <label>
                    Calificación (0 – {gradeModal.maxScore}) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={gradeModal.maxScore}
                    step="0.01"
                    value={gradeModal.score}
                    onChange={(e) =>
                      setGradeModal((p) => ({ ...p, score: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Estado</label>
                  <select
                    value={gradeModal.submission_status}
                    onChange={(e) =>
                      setGradeModal((p) => ({
                        ...p,
                        submission_status: e.target.value,
                      }))
                    }
                  >
                    <option value="calificado">Calificado</option>
                    <option value="devuelto">Devuelto para corrección</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Comentarios del docente</label>
                <textarea
                  rows={3}
                  placeholder="Excelente análisis, recuerda incluir la bibliografía..."
                  value={gradeModal.teacher_feedback}
                  onChange={(e) =>
                    setGradeModal((p) => ({
                      ...p,
                      teacher_feedback: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setGradeModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar calificación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
