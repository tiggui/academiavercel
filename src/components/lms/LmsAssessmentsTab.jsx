import { useMemo, useState } from "react";
import {
  ASSESSMENT_TYPE_OPTIONS,
  deleteLmsAssessment,
  saveLmsAssessment,
} from "../../services/lmsService";

const TYPE_BADGE = {
  tarea: "badge-planned",
  cuestionario: "badge-current",
  examen: "badge-suspended",
};

function createEmptyQuestion() {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    prompt: "",
    options: ["", "", "", ""],
    correctIndex: 0,
    points: 4,
  };
}

export default function LmsAssessmentsTab({
  assessments,
  sections,
  courses,
  teachers,
  currentUserId,
  defaultTeacherId = "",
  onReload,
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [modalItem, setModalItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filtered = useMemo(() => {
    return assessments.filter(
      (a) => typeFilter === "all" || a.assessment_type === typeFilter
    );
  }, [assessments, typeFilter]);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalItem.section_id || !modalItem.title.trim()) {
      setError("Sección y título son obligatorios.");
      return;
    }

    const cleanedQuestions =
      modalItem.assessment_type === "tarea"
        ? []
        : (modalItem.questions || []).filter(
            (q) =>
              q.prompt.trim() && q.options.some((opt) => opt.trim().length > 0)
          );

    setSaving(true);
    try {
      await saveLmsAssessment(
        {
          ...modalItem,
          due_at: modalItem.due_at
            ? new Date(modalItem.due_at).toISOString()
            : null,
          questions: cleanedQuestions,
        },
        currentUserId
      );
      setModalItem(null);
      await onReload();
      setFeedback("Evaluación / tarea guardada correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteLmsAssessment(item.id);
      await onReload();
      setFeedback(`"${item.title}" eliminado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Tareas, cuestionarios y exámenes</h3>
            <p className="subtitle">
              Actividades evaluables con fecha límite, puntaje máximo y banco de preguntas.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={sections.length === 0}
            onClick={() => {
              setError("");
              setFeedback("");
              setModalItem({
                id: null,
                section_id: sections[0]?.id || "",
                course_id: courses[0]?.id || "",
                teacher_id: defaultTeacherId || teachers[0]?.id || "",
                assessment_type: "tarea",
                title: "",
                instructions: "",
                due_at: "",
                max_score: 20,
                time_limit_minutes: "",
                questions: [],
                is_published: true,
              });
            }}
          >
            + Nueva actividad
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">Todas las actividades</option>
              {ASSESSMENT_TYPE_OPTIONS.map((opt) => (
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
                <th>Tipo</th>
                <th>Actividad</th>
                <th>Sección / Curso</th>
                <th>Fecha límite</th>
                <th>Puntaje</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span
                      className={`badge ${
                        TYPE_BADGE[item.assessment_type] || "badge-planned"
                      }`}
                    >
                      {ASSESSMENT_TYPE_OPTIONS.find(
                        (o) => o.value === item.assessment_type
                      )?.label || item.assessment_type}
                    </span>
                  </td>
                  <td>
                    <strong>{item.title}</strong>
                    <div className="cell-sub">
                      {item.questions?.length > 0
                        ? `${item.questions.length} preguntas interactivas`
                        : item.instructions || "Entrega de trabajo"}
                    </div>
                  </td>
                  <td>
                    <div>{item.academic_sections?.name || "—"}</div>
                    <div className="cell-sub">
                      {item.academic_courses?.name || "General"}
                    </div>
                  </td>
                  <td>
                    {item.due_at
                      ? new Date(item.due_at).toLocaleString("es-CO")
                      : "Sin fecha límite"}
                  </td>
                  <td>{item.max_score} pts</td>
                  <td>
                    <span
                      className={`badge ${
                        item.is_published ? "badge-active" : "badge-inactive"
                      }`}
                    >
                      {item.is_published ? "Publicada" : "Borrador"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setModalItem({
                            ...item,
                            course_id: item.course_id || "",
                            teacher_id: item.teacher_id || "",
                            instructions: item.instructions || "",
                            due_at: item.due_at
                              ? new Date(item.due_at).toISOString().slice(0, 16)
                              : "",
                            time_limit_minutes: item.time_limit_minutes ?? "",
                            questions: item.questions || [],
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDelete(item)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    No hay tareas, cuestionarios ni exámenes creados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>
                {modalItem.id
                  ? "Editar actividad evaluable"
                  : "Crear tarea, cuestionario o examen"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalItem(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Tipo de actividad *</label>
                  <select
                    value={modalItem.assessment_type}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      setModalItem((p) => ({
                        ...p,
                        assessment_type: nextType,
                        questions:
                          nextType !== "tarea" && p.questions.length === 0
                            ? [createEmptyQuestion()]
                            : p.questions,
                      }));
                    }}
                  >
                    {ASSESSMENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Puntaje máximo *</label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    value={modalItem.max_score}
                    onChange={(e) =>
                      setModalItem((p) => ({ ...p, max_score: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Título *</label>
                <input
                  type="text"
                  placeholder="Ej. Cuestionario 1: Ecuaciones lineales"
                  value={modalItem.title}
                  onChange={(e) =>
                    setModalItem((p) => ({ ...p, title: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Sección *</label>
                  <select
                    value={modalItem.section_id}
                    onChange={(e) =>
                      setModalItem((p) => ({
                        ...p,
                        section_id: e.target.value,
                      }))
                    }
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.shift})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Curso</label>
                  <select
                    value={modalItem.course_id}
                    onChange={(e) =>
                      setModalItem((p) => ({ ...p, course_id: e.target.value }))
                    }
                  >
                    <option value="">General</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Fecha límite de entrega</label>
                  <input
                    type="datetime-local"
                    value={modalItem.due_at}
                    onChange={(e) =>
                      setModalItem((p) => ({ ...p, due_at: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Tiempo límite (minutos, opcional)</label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Ej. 45"
                    value={modalItem.time_limit_minutes}
                    onChange={(e) =>
                      setModalItem((p) => ({
                        ...p,
                        time_limit_minutes: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Instrucciones para el estudiante</label>
                <textarea
                  rows={2}
                  value={modalItem.instructions}
                  onChange={(e) =>
                    setModalItem((p) => ({
                      ...p,
                      instructions: e.target.value,
                    }))
                  }
                />
              </div>

              {modalItem.assessment_type !== "tarea" && (
                <div className="questions-builder">
                  <div className="panel-header">
                    <strong>
                      Preguntas del {modalItem.assessment_type} (
                      {modalItem.questions.length})
                    </strong>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() =>
                        setModalItem((p) => ({
                          ...p,
                          questions: [...p.questions, createEmptyQuestion()],
                        }))
                      }
                    >
                      + Agregar pregunta
                    </button>
                  </div>

                  {modalItem.questions.map((q, qIdx) => (
                    <div key={q.id || qIdx} className="question-card">
                      <div className="panel-header">
                        <strong>Pregunta {qIdx + 1}</strong>
                        <button
                          type="button"
                          className="btn-danger btn-xs"
                          onClick={() =>
                            setModalItem((p) => ({
                              ...p,
                              questions: p.questions.filter(
                                (_, idx) => idx !== qIdx
                              ),
                            }))
                          }
                        >
                          Quitar
                        </button>
                      </div>

                      <div className="field">
                        <input
                          type="text"
                          placeholder="Enunciado de la pregunta..."
                          value={q.prompt}
                          onChange={(e) =>
                            setModalItem((p) => ({
                              ...p,
                              questions: p.questions.map((item, idx) =>
                                idx === qIdx
                                  ? { ...item, prompt: e.target.value }
                                  : item
                              ),
                            }))
                          }
                        />
                      </div>

                      <div className="options-grid">
                        {q.options.map((opt, optIdx) => (
                          <div key={optIdx} className="option-input-row">
                            <input
                              type="radio"
                              name={`correct-${qIdx}`}
                              checked={Number(q.correctIndex) === optIdx}
                              onChange={() =>
                                setModalItem((p) => ({
                                  ...p,
                                  questions: p.questions.map((item, idx) =>
                                    idx === qIdx
                                      ? { ...item, correctIndex: optIdx }
                                      : item
                                  ),
                                }))
                              }
                            />
                            <input
                              type="text"
                              placeholder={`Opción ${optIdx + 1}`}
                              value={opt}
                              onChange={(e) =>
                                setModalItem((p) => ({
                                  ...p,
                                  questions: p.questions.map((item, idx) =>
                                    idx === qIdx
                                      ? {
                                          ...item,
                                          options: item.options.map((o, oi) =>
                                            oi === optIdx ? e.target.value : o
                                          ),
                                        }
                                      : item
                                  ),
                                }))
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(modalItem.is_published)}
                  onChange={(e) =>
                    setModalItem((p) => ({
                      ...p,
                      is_published: e.target.checked,
                    }))
                  }
                />
                <span>Publicar inmediatamente</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalItem(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar actividad"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
