import { useCallback, useEffect, useState } from "react";
import {
  ASSESSMENT_TYPE_OPTIONS,
  MATERIAL_TYPE_OPTIONS,
  fetchStudentLmsBundle,
  getVideoEmbedUrl,
  submitStudentAssessment,
  uploadLmsFile,
} from "../../services/lmsService";
import {
  PLATFORM_OPTIONS,
  fetchStudentVirtualSessions,
  recordVirtualSessionAccess,
} from "../../services/virtualClassService";

export default function StudentLmsSection({ studentId }) {
  const [bundle, setBundle] = useState({
    materials: [],
    assessments: [],
    submissions: [],
  });
  const [virtualSessions, setVirtualSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [previewVideo, setPreviewVideo] = useState(null);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [submissionText, setSubmissionText] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [answers, setAnswers] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [lmsData, virtualData] = await Promise.all([
        fetchStudentLmsBundle(studentId),
        fetchStudentVirtualSessions(studentId),
      ]);
      setBundle(lmsData);
      setVirtualSessions(virtualData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openAssessmentModal(assessment) {
    const existing = bundle.submissions.find(
      (s) => s.assessment_id === assessment.id
    );
    setError("");
    setFeedback("");
    setActiveAssessment(assessment);
    setSubmissionText(existing?.submission_text || "");
    setAttachmentUrl(existing?.attachment_url || "");
    setAttachmentName(existing?.attachment_name || "");
    setAnswers(
      Array.isArray(existing?.answers) && existing.answers.length > 0
        ? existing.answers
        : new Array((assessment.questions || []).length).fill(null)
    );
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadLmsFile(file, `submissions/${studentId}`);
      setAttachmentUrl(uploaded.publicUrl);
      setAttachmentName(uploaded.fileName);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmitAssessment(event) {
    event.preventDefault();
    if (!activeAssessment) return;
    setSubmitting(true);
    setError("");
    setFeedback("");

    try {
      const result = await submitStudentAssessment({
        assessmentId: activeAssessment.id,
        submissionText,
        attachmentUrl,
        attachmentName,
        answers,
      });
      setActiveAssessment(null);
      await loadData();
      setFeedback(
        result.score !== null && result.score !== undefined
          ? `Evaluación enviada. Calificación obtenida: ${result.score} / ${activeAssessment.max_score}.`
          : "Trabajo entregado correctamente."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinVirtualClass(session) {
    try {
      await recordVirtualSessionAccess(
        session.id,
        studentId,
        "student",
        "acceso_estudiante"
      );
    } catch {
      // No bloquea el ingreso al enlace si falla el log
    }
    window.open(session.meeting_url, "_blank", "noopener,noreferrer");
  }

  if (loading) {
    return <div className="panel panel-state">Cargando Aula Virtual...</div>;
  }

  return (
    <div className="admin-stack">
      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="panel">
        <h3>Clases virtuales (Google Meet / Zoom)</h3>
        <p className="subtitle">
          Accede directamente a tus clases en vivo, materiales de cada sesión y grabaciones.
        </p>
        <div className="cards-grid" style={{ marginTop: "0.9rem" }}>
          {virtualSessions.map((ses) => (
            <article key={ses.id} className="entity-card">
              <div className="entity-card-top">
                <div>
                  <div className="title-with-badge">
                    <span
                      className={`badge ${
                        ses.platform === "google_meet"
                          ? "badge-active"
                          : "badge-planned"
                      }`}
                    >
                      {PLATFORM_OPTIONS.find((p) => p.value === ses.platform)
                        ?.label || ses.platform}
                    </span>
                    <span className="pill">{ses.status}</span>
                  </div>
                  <h4>{ses.title}</h4>
                  <p className="subtitle">
                    {ses.session_date} · {ses.start_time.slice(0, 5)}–
                    {ses.end_time.slice(0, 5)} ·{" "}
                    {ses.academic_courses?.name || "Clase"}
                  </p>
                </div>
              </div>

              {(ses.virtual_session_materials || []).length > 0 && (
                <div className="chips-wrap">
                  {ses.virtual_session_materials.map((m) => (
                    <a
                      key={m.id}
                      href={m.resource_url}
                      target="_blank"
                      rel="noreferrer"
                      className="chip"
                      style={{ textDecoration: "none" }}
                    >
                      {m.title} ({m.material_type})
                    </a>
                  ))}
                </div>
              )}

              <div className="row-actions">
                {["programada", "en_vivo"].includes(ses.status) && (
                  <button
                    type="button"
                    className="btn-primary btn-xs"
                    onClick={() => handleJoinVirtualClass(ses)}
                  >
                    Entrar por{" "}
                    {ses.platform === "google_meet" ? "Google Meet" : "Zoom"}
                  </button>
                )}
                {ses.recording_url && (
                  <a
                    href={ses.recording_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary btn-xs btn-link-btn"
                  >
                    Ver grabación
                  </a>
                )}
              </div>
            </article>
          ))}
          {virtualSessions.length === 0 && (
            <p className="subtitle">
              No hay sesiones virtuales programadas para tus secciones.
            </p>
          )}
        </div>
      </section>

      <section className="panel">
        <h3>Materiales de estudio (PDF, Presentaciones, Videos)</h3>
        <div className="cards-grid" style={{ marginTop: "0.9rem" }}>
          {bundle.materials.map((mat) => {
            const embedUrl =
              mat.material_type === "video"
                ? getVideoEmbedUrl(mat.resource_url)
                : null;
            return (
              <article key={mat.id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <div className="title-with-badge">
                      <span className="pill">
                        {MATERIAL_TYPE_OPTIONS.find(
                          (o) => o.value === mat.material_type
                        )?.label || mat.material_type}
                      </span>
                      {mat.week_label && (
                        <span className="chip">{mat.week_label}</span>
                      )}
                    </div>
                    <h4>{mat.title}</h4>
                    <p className="subtitle">
                      {mat.academic_courses?.name || "Curso"} ·{" "}
                      {mat.academic_sections?.name || ""}
                    </p>
                  </div>
                </div>
                {mat.description && (
                  <p className="subtitle">{mat.description}</p>
                )}
                <div className="row-actions">
                  {embedUrl ? (
                    <button
                      type="button"
                      className="btn-primary btn-xs"
                      onClick={() => setPreviewVideo({ ...mat, embedUrl })}
                    >
                      Ver video
                    </button>
                  ) : (
                    <a
                      href={mat.resource_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary btn-xs btn-link-btn"
                    >
                      Abrir material
                    </a>
                  )}
                </div>
              </article>
            );
          })}
          {bundle.materials.length === 0 && (
            <p className="subtitle">
              Aún no hay materiales publicados para tus secciones.
            </p>
          )}
        </div>
      </section>

      <section className="panel">
        <h3>Tareas, cuestionarios, exámenes y calificaciones</h3>
        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Actividad</th>
                <th>Fecha límite</th>
                <th>Estado entrega</th>
                <th>Calificación</th>
                <th>Comentarios del docente</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {bundle.assessments.map((ass) => {
                const sub = bundle.submissions.find(
                  (s) => s.assessment_id === ass.id
                );
                return (
                  <tr key={ass.id}>
                    <td>
                      <span className="pill">
                        {ASSESSMENT_TYPE_OPTIONS.find(
                          (o) => o.value === ass.assessment_type
                        )?.label || ass.assessment_type}
                      </span>{" "}
                      <strong>{ass.title}</strong>
                      <div className="cell-sub">
                        {ass.academic_courses?.name || "Curso"} · Máx.{" "}
                        {ass.max_score} pts
                      </div>
                    </td>
                    <td>
                      {ass.due_at
                        ? new Date(ass.due_at).toLocaleString("es-CO")
                        : "Abierta"}
                    </td>
                    <td>
                      <span className="pill">
                        {sub ? sub.submission_status : "Pendiente"}
                      </span>
                    </td>
                    <td>
                      <strong>
                        {sub?.score !== null && sub?.score !== undefined
                          ? `${sub.score} / ${ass.max_score}`
                          : "—"}
                      </strong>
                    </td>
                    <td>{sub?.teacher_feedback || "—"}</td>
                    <td>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        onClick={() => openAssessmentModal(ass)}
                      >
                        {sub
                          ? "Ver / Reenviar"
                          : ass.assessment_type === "tarea"
                          ? "Entregar"
                          : "Responder"}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {bundle.assessments.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No tienes tareas ni evaluaciones publicadas todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {activeAssessment && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <div>
                <h3>{activeAssessment.title}</h3>
                <p className="subtitle">
                  {activeAssessment.instructions ||
                    "Completa tu entrega y envíala para revisión."}
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setActiveAssessment(null)}
              >
                Cerrar
              </button>
            </header>

            <form
              className="registration-form"
              onSubmit={handleSubmitAssessment}
            >
              {(activeAssessment.questions || []).length > 0 && (
                <div className="questions-builder">
                  {activeAssessment.questions.map((q, qIdx) => (
                    <div key={q.id || qIdx} className="question-card">
                      <strong>
                        {qIdx + 1}. {q.prompt}
                      </strong>
                      <div className="options-grid">
                        {q.options.map((opt, optIdx) => (
                          <label key={optIdx} className="option-input-row">
                            <input
                              type="radio"
                              name={`ans-${qIdx}`}
                              checked={Number(answers[qIdx]) === optIdx}
                              onChange={() =>
                                setAnswers((prev) =>
                                  prev.map((a, i) => (i === qIdx ? optIdx : a))
                                )
                              }
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="field">
                <label>Respuesta / Comentario de entrega</label>
                <textarea
                  rows={3}
                  placeholder="Escribe aquí tu respuesta o notas de la entrega..."
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Adjuntar trabajo (PDF, documento o imagen)</label>
                <input type="file" onChange={handleFileUpload} />
                {uploading && (
                  <span className="cell-sub">Subiendo archivo...</span>
                )}
                {attachmentUrl && (
                  <span className="cell-sub">
                    Archivo listo: <strong>{attachmentName}</strong>
                  </span>
                )}
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setActiveAssessment(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={submitting || uploading}
                >
                  {submitting ? "Enviando..." : "Enviar entrega"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewVideo && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>{previewVideo.title}</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setPreviewVideo(null)}
              >
                Cerrar
              </button>
            </header>
            <div className="video-embed-box">
              <iframe
                src={previewVideo.embedUrl}
                title={previewVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
