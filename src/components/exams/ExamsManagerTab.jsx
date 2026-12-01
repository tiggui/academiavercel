import { useMemo, useState } from "react";
import {
  DIFFICULTY_OPTIONS,
  EXAM_TYPE_OPTIONS,
  deleteExam,
  saveExam,
} from "../../services/examBankService";

const EMPTY_EXAM = {
  id: null,
  exam_type: "simulacro",
  title: "",
  description: "",
  cycle_id: "",
  section_id: "",
  course_id: "",
  time_limit_minutes: 60,
  scheduled_start: "",
  scheduled_end: "",
  penalty_wrong: 0,
  shuffle_questions: true,
  is_published: true,
};

export default function ExamsManagerTab({
  exams,
  questions,
  courses,
  cycles,
  sections,
  currentUserId,
  onReload,
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [modalExam, setModalExam] = useState(null);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [bankFilterCourse, setBankFilterCourse] = useState("all");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredExams = useMemo(() => {
    return exams.filter(
      (ex) => typeFilter === "all" || ex.exam_type === typeFilter
    );
  }, [exams, typeFilter]);

  const filteredBankForModal = useMemo(() => {
    return questions.filter(
      (q) =>
        q.is_active &&
        (bankFilterCourse === "all" || q.course_id === bankFilterCourse)
    );
  }, [questions, bankFilterCourse]);

  function openNewModal() {
    setError("");
    setFeedback("");
    setModalExam({
      ...EMPTY_EXAM,
      cycle_id: cycles[0]?.id || "",
    });
    setSelectedQuestionIds([]);
  }

  function handleAutoPick(count) {
    const pool = [...filteredBankForModal];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setSelectedQuestionIds(pool.slice(0, count).map((q) => q.id));
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalExam.title.trim()) {
      setError("El título del examen es obligatorio.");
      return;
    }
    if (selectedQuestionIds.length === 0) {
      setError("Selecciona al menos una pregunta del banco.");
      return;
    }

    setSaving(true);
    try {
      await saveExam(
        {
          ...modalExam,
          scheduled_start: modalExam.scheduled_start
            ? new Date(modalExam.scheduled_start).toISOString()
            : null,
          scheduled_end: modalExam.scheduled_end
            ? new Date(modalExam.scheduled_end).toISOString()
            : null,
        },
        selectedQuestionIds,
        currentUserId
      );
      setModalExam(null);
      await onReload();
      setFeedback("Examen guardado correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(exam) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteExam(exam.id);
      await onReload();
      setFeedback(`"${exam.title}" eliminado.`);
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
            <h3>Exámenes simulacro y evaluaciones programadas</h3>
            <p className="subtitle">
              Configura tiempo límite, ventana de evaluación, penalización por error y preguntas.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={questions.length === 0}
            onClick={openNewModal}
          >
            + Crear examen / simulacro
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">Simulacros y evaluaciones</option>
              {EXAM_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="cards-grid">
          {filteredExams.map((ex) => (
            <article key={ex.id} className="entity-card">
              <div className="entity-card-top">
                <div>
                  <div className="title-with-badge">
                    <span
                      className={`badge ${
                        ex.exam_type === "simulacro"
                          ? "badge-current"
                          : "badge-planned"
                      }`}
                    >
                      {EXAM_TYPE_OPTIONS.find((t) => t.value === ex.exam_type)
                        ?.label || ex.exam_type}
                    </span>
                    <span className="pill">
                      {ex.time_limit_minutes} min
                    </span>
                    <span
                      className={`badge ${
                        ex.is_published ? "badge-active" : "badge-inactive"
                      }`}
                    >
                      {ex.is_published ? "Publicado" : "Borrador"}
                    </span>
                  </div>
                  <h4>{ex.title}</h4>
                  <p className="subtitle">
                    {ex.exam_questions?.length || 0} preguntas ·{" "}
                    {ex.academic_sections?.name || "Todas las secciones"} ·{" "}
                    {ex.academic_cycles?.name || "General"}
                  </p>
                </div>
              </div>

              {ex.description && <p className="subtitle">{ex.description}</p>}

              {(ex.scheduled_start || ex.scheduled_end) && (
                <div className="cell-sub">
                  Ventana:{" "}
                  {ex.scheduled_start
                    ? new Date(ex.scheduled_start).toLocaleString("es-CO")
                    : "—"}{" "}
                  →{" "}
                  {ex.scheduled_end
                    ? new Date(ex.scheduled_end).toLocaleString("es-CO")
                    : "—"}
                </div>
              )}

              <div className="row-actions">
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() => {
                    setModalExam({
                      ...ex,
                      cycle_id: ex.cycle_id || "",
                      section_id: ex.section_id || "",
                      course_id: ex.course_id || "",
                      description: ex.description || "",
                      scheduled_start: ex.scheduled_start
                        ? new Date(ex.scheduled_start)
                            .toISOString()
                            .slice(0, 16)
                        : "",
                      scheduled_end: ex.scheduled_end
                        ? new Date(ex.scheduled_end).toISOString().slice(0, 16)
                        : "",
                    });
                    setSelectedQuestionIds(
                      (ex.exam_questions || [])
                        .sort((a, b) => a.question_order - b.question_order)
                        .map((eq) => eq.question_id)
                    );
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn-danger btn-xs"
                  disabled={saving}
                  onClick={() => handleDelete(ex)}
                >
                  Eliminar
                </button>
              </div>
            </article>
          ))}
          {filteredExams.length === 0 && (
            <p className="subtitle">No hay exámenes configurados aún.</p>
          )}
        </div>
      </section>

      {modalExam && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>
                {modalExam.id
                  ? "Editar examen / simulacro"
                  : "Nuevo examen / simulacro"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalExam(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Tipo *</label>
                  <select
                    value={modalExam.exam_type}
                    onChange={(e) =>
                      setModalExam((p) => ({ ...p, exam_type: e.target.value }))
                    }
                  >
                    {EXAM_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Tiempo límite (minutos) *</label>
                  <input
                    type="number"
                    min={1}
                    value={modalExam.time_limit_minutes}
                    onChange={(e) =>
                      setModalExam((p) => ({
                        ...p,
                        time_limit_minutes: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Título del examen *</label>
                <input
                  type="text"
                  placeholder="Ej. Simulacro Admisión Medicina - Semana 4"
                  value={modalExam.title}
                  onChange={(e) =>
                    setModalExam((p) => ({ ...p, title: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Ciclo académico</label>
                  <select
                    value={modalExam.cycle_id}
                    onChange={(e) =>
                      setModalExam((p) => ({ ...p, cycle_id: e.target.value }))
                    }
                  >
                    <option value="">General</option>
                    {cycles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Sección (opcional)</label>
                  <select
                    value={modalExam.section_id}
                    onChange={(e) =>
                      setModalExam((p) => ({
                        ...p,
                        section_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Todas las secciones</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.shift})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Inicio programado (opcional)</label>
                  <input
                    type="datetime-local"
                    value={modalExam.scheduled_start}
                    onChange={(e) =>
                      setModalExam((p) => ({
                        ...p,
                        scheduled_start: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Cierre programado (opcional)</label>
                  <input
                    type="datetime-local"
                    value={modalExam.scheduled_end}
                    onChange={(e) =>
                      setModalExam((p) => ({
                        ...p,
                        scheduled_end: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Penalización por respuesta incorrecta (pts)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={modalExam.penalty_wrong}
                    onChange={(e) =>
                      setModalExam((p) => ({
                        ...p,
                        penalty_wrong: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Descripción</label>
                  <input
                    type="text"
                    value={modalExam.description}
                    onChange={(e) =>
                      setModalExam((p) => ({
                        ...p,
                        description: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="questions-builder">
                <div className="panel-header">
                  <div>
                    <strong>
                      Preguntas seleccionadas ({selectedQuestionIds.length})
                    </strong>
                  </div>
                  <div className="row-actions">
                    <select
                      className="inline-select"
                      style={{ width: "auto" }}
                      value={bankFilterCourse}
                      onChange={(e) => setBankFilterCourse(e.target.value)}
                    >
                      <option value="all">Todas las asignaturas</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() => handleAutoPick(5)}
                    >
                      Auto-elegir 5
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() => handleAutoPick(10)}
                    >
                      Auto-elegir 10
                    </button>
                  </div>
                </div>

                <div className="bank-picker-list">
                  {filteredBankForModal.map((q) => {
                    const checked = selectedQuestionIds.includes(q.id);
                    return (
                      <label key={q.id} className="permission-checkbox">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedQuestionIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== q.id)
                                : [...prev, q.id]
                            )
                          }
                        />
                        <div>
                          <strong>{q.prompt}</strong>
                          <span>
                            {q.academic_courses?.name} · {q.topic} ·{" "}
                            {DIFFICULTY_OPTIONS.find(
                              (d) => d.value === q.difficulty
                            )?.label || q.difficulty}{" "}
                            ({q.points} pts)
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(modalExam.is_published)}
                  onChange={(e) =>
                    setModalExam((p) => ({
                      ...p,
                      is_published: e.target.checked,
                    }))
                  }
                />
                <span>Publicado para estudiantes</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalExam(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar examen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
