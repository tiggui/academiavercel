import { useMemo, useState } from "react";
import {
  getVideoEmbedUrl,
  gradeVirtualLessonSubmission,
} from "../../services/virtualCoursesService";

export default function VirtualClassroomGradingTab({
  courses,
  units,
  lessons,
  submissions,
  onReload,
}) {
  const [selectedCourseId, setSelectedCourseId] = useState(
    courses[0]?.id || ""
  );
  const [activeLesson, setActiveLesson] = useState(null);
  const [gradingRow, setGradingRow] = useState(null);
  const [gradeScore, setGradeScore] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const courseUnits = useMemo(
    () =>
      units
        .filter((u) => u.course_id === selectedCourseId)
        .sort((a, b) => a.unit_order - b.unit_order),
    [units, selectedCourseId]
  );

  const courseSubmissions = useMemo(
    () =>
      submissions.filter(
        (s) => !selectedCourseId || s.course_id === selectedCourseId
      ),
    [submissions, selectedCourseId]
  );

  function openGradeModal(row) {
    setGradingRow(row);
    setGradeScore(row.score ?? "");
    setGradeFeedback(row.teacher_feedback || "");
    setError("");
  }

  async function handleSaveGrade(e) {
    e.preventDefault();
    if (!gradingRow) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await gradeVirtualLessonSubmission(gradingRow.id, {
        score: gradeScore,
        feedback: gradeFeedback,
        status: "calificado",
      });
      setGradingRow(null);
      setFeedback("Entrega calificada y progreso actualizado.");
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const embedUrl = activeLesson?.video_url
    ? getVideoEmbedUrl(activeLesson.video_url)
    : null;

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Aula virtual de cursos (Videos, PDF, tareas y evaluaciones)</h3>
            <p className="subtitle">
              Previsualiza el contenido que ven tus estudiantes y califica las
              tareas enviadas.
            </p>
          </div>
          <select
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(e.target.value);
              setActiveLesson(null);
            }}
          >
            <option value="">Todos los cursos</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </div>

        {selectedCourseId && (
          <div className="split-panels" style={{ marginTop: "1rem" }}>
            <div className="admin-stack">
              {courseUnits.map((unit) => {
                const uLessons = lessons
                  .filter((l) => l.unit_id === unit.id)
                  .sort((a, b) => a.lesson_order - b.lesson_order);
                return (
                  <div key={unit.id} className="entity-card">
                    <strong>
                      Unidad {unit.unit_order}: {unit.title}
                    </strong>
                    <div className="admin-stack" style={{ marginTop: "0.5rem" }}>
                      {uLessons.map((lesson) => (
                        <button
                          key={lesson.id}
                          type="button"
                          className={`list-row-card ${
                            activeLesson?.id === lesson.id ? "is-selected" : ""
                          }`}
                          style={{ textAlign: "left", cursor: "pointer" }}
                          onClick={() => setActiveLesson(lesson)}
                        >
                          <div>
                            <span className="pill">{lesson.lesson_type}</span>{" "}
                            <strong>{lesson.title}</strong>
                          </div>
                          <span className="subtitle">
                            {lesson.duration_minutes} min
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {courseUnits.length === 0 && (
                <p className="subtitle">
                  Este curso aún no tiene unidades publicadas.
                </p>
              )}
            </div>

            <div className="entity-card">
              {activeLesson ? (
                <div className="admin-stack">
                  <div className="title-with-badge">
                    <span className="pill">{activeLesson.lesson_type}</span>
                    <span className="chip">
                      {activeLesson.duration_minutes} min
                    </span>
                  </div>
                  <h4>{activeLesson.title}</h4>
                  <p className="subtitle">{activeLesson.description}</p>

                  {activeLesson.lesson_type === "video" &&
                    (embedUrl ? (
                      <div className="video-embed-wrap">
                        <iframe
                          src={embedUrl}
                          title={activeLesson.title}
                          allowFullScreen
                        />
                      </div>
                    ) : activeLesson.video_url ? (
                      <a
                        href={activeLesson.video_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-primary btn-compact"
                      >
                        Abrir enlace de video
                      </a>
                    ) : null)}

                  {activeLesson.lesson_type === "pdf" && activeLesson.pdf_url && (
                    <a
                      href={activeLesson.pdf_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary btn-compact"
                    >
                      Abrir / Descargar PDF ({activeLesson.pdf_name || "Guía"})
                    </a>
                  )}

                  {activeLesson.content_body && (
                    <pre className="lesson-reading-box">
                      {activeLesson.content_body}
                    </pre>
                  )}

                  {activeLesson.lesson_type === "evaluacion" &&
                    Array.isArray(activeLesson.questions) && (
                      <div className="admin-stack">
                        <strong>
                          Preguntas ({activeLesson.questions.length}) · Nota
                          máxima {activeLesson.max_score}
                        </strong>
                        {activeLesson.questions.map((q, i) => (
                          <div key={i} className="panel">
                            <strong>
                              {i + 1}. {q.prompt}
                            </strong>
                            <ul className="plain-list">
                              {(q.options || []).map((o, oi) => (
                                <li key={oi}>{o}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              ) : (
                <p className="subtitle">
                  Selecciona una lección para previsualizar su video, PDF,
                  lectura, tarea o evaluación.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <h4>Entregas de tareas y evaluaciones ({courseSubmissions.length})</h4>
        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Estudiante</th>
                <th>Curso / Lección</th>
                <th>Tipo</th>
                <th>Respuesta / Adjunto</th>
                <th>Nota</th>
                <th>Estado</th>
                <th>Calificar</th>
              </tr>
            </thead>
            <tbody>
              {courseSubmissions.map((sub) => (
                <tr key={sub.id}>
                  <td>
                    <div>{sub.students?.full_name || "Estudiante"}</div>
                    <small className="subtitle">{sub.students?.email}</small>
                  </td>
                  <td>
                    <div>{sub.virtual_courses?.title}</div>
                    <small className="subtitle">
                      {sub.virtual_course_lessons?.title}
                    </small>
                  </td>
                  <td>
                    <span className="pill">{sub.submission_type}</span>
                  </td>
                  <td>
                    {sub.submission_text && (
                      <div className="subtitle">{sub.submission_text}</div>
                    )}
                    {sub.attachment_url && (
                      <a
                        href={sub.attachment_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {sub.attachment_name || "Ver archivo"}
                      </a>
                    )}
                  </td>
                  <td>
                    <strong>
                      {sub.score !== null && sub.score !== undefined
                        ? `${sub.score} / ${sub.max_score}`
                        : "Pendiente"}
                    </strong>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        sub.status === "calificado"
                          ? "badge-active"
                          : "badge-pending"
                      }`}
                    >
                      {sub.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() => openGradeModal(sub)}
                    >
                      Calificar
                    </button>
                  </td>
                </tr>
              ))}
              {courseSubmissions.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Aún no hay entregas registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {gradingRow && (
        <div className="modal-backdrop" onClick={() => setGradingRow(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">Revisión docente</span>
                <h3>{gradingRow.students?.full_name}</h3>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setGradingRow(null)}
              >
                Cerrar
              </button>
            </div>
            <form onSubmit={handleSaveGrade} className="admin-stack">
              <label>
                <span>Nota (máx. {gradingRow.max_score})</span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max={gradingRow.max_score}
                  required
                  value={gradeScore}
                  onChange={(e) => setGradeScore(e.target.value)}
                />
              </label>
              <label>
                <span>Retroalimentación del docente</span>
                <textarea
                  rows={3}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button
                  type="submit"
                  className="btn-primary btn-compact"
                  disabled={saving}
                >
                  {saving ? "Guardando..." : "Guardar calificación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
