import { useMemo, useState } from "react";
import {
  DIFFICULTY_OPTIONS,
  deleteQuestion,
  saveQuestion,
} from "../../services/examBankService";

const DIFFICULTY_BADGE = {
  basico: "badge-active",
  intermedio: "badge-current",
  avanzado: "badge-suspended",
};

const EMPTY_QUESTION = {
  id: null,
  course_id: "",
  topic: "",
  difficulty: "intermedio",
  prompt: "",
  options: ["", "", "", ""],
  correct_index: 0,
  points: 4,
  explanation: "",
  is_active: true,
};

export default function QuestionBankTab({
  questions,
  courses,
  currentUserId,
  onReload,
}) {
  const [courseFilter, setCourseFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [topicSearch, setTopicSearch] = useState("");
  const [modalQuestion, setModalQuestion] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredQuestions = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    return questions.filter((item) => {
      const matchCourse =
        courseFilter === "all" || item.course_id === courseFilter;
      const matchDiff =
        difficultyFilter === "all" || item.difficulty === difficultyFilter;
      const matchTopic =
        !q ||
        item.topic.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q);
      return matchCourse && matchDiff && matchTopic;
    });
  }, [questions, courseFilter, difficultyFilter, topicSearch]);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (
      !modalQuestion.course_id ||
      !modalQuestion.topic.trim() ||
      !modalQuestion.prompt.trim()
    ) {
      setError("Asignatura, tema y enunciado son obligatorios.");
      return;
    }
    const cleanOptions = modalQuestion.options.map((o) => o.trim());
    if (cleanOptions.some((o) => o.length === 0)) {
      setError("Completa las 4 alternativas de opción múltiple.");
      return;
    }

    setSaving(true);
    try {
      await saveQuestion(modalQuestion, currentUserId);
      setModalQuestion(null);
      await onReload();
      setFeedback("Pregunta guardada en el banco.");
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
      await deleteQuestion(item.id);
      await onReload();
      setFeedback("Pregunta eliminada del banco.");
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
            <h3>Banco de preguntas de opción múltiple</h3>
            <p className="subtitle">
              Clasificadas por asignatura, tema y nivel de dificultad para armar simulacros.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={courses.length === 0}
            onClick={() => {
              setError("");
              setFeedback("");
              setModalQuestion({
                ...EMPTY_QUESTION,
                course_id: courses[0]?.id || "",
              });
            }}
          >
            + Nueva pregunta
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <input
              type="search"
              placeholder="Buscar por tema o enunciado..."
              value={topicSearch}
              onChange={(e) => setTopicSearch(e.target.value)}
            />
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
            >
              <option value="all">Todas las asignaturas</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
            >
              <option value="all">Todas las dificultades</option>
              {DIFFICULTY_OPTIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="admin-stack">
          {filteredQuestions.map((item, idx) => {
            const solution = Array.isArray(item.question_bank_solutions)
              ? item.question_bank_solutions[0]
              : item.question_bank_solutions;
            const correctIdx = solution?.correct_index ?? 0;

            return (
              <article key={item.id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <div className="title-with-badge">
                      <span className="pill">
                        {item.academic_courses?.name || "Asignatura"}
                      </span>
                      <span className="chip">{item.topic}</span>
                      <span
                        className={`badge ${
                          DIFFICULTY_BADGE[item.difficulty] || "badge-current"
                        }`}
                      >
                        {DIFFICULTY_OPTIONS.find(
                          (d) => d.value === item.difficulty
                        )?.label || item.difficulty}
                      </span>
                      <span className="muted-inline">{item.points} pts</span>
                    </div>
                    <h4 style={{ marginTop: "0.5rem" }}>
                      {idx + 1}. {item.prompt}
                    </h4>
                  </div>

                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() =>
                        setModalQuestion({
                          id: item.id,
                          course_id: item.course_id,
                          topic: item.topic,
                          difficulty: item.difficulty,
                          prompt: item.prompt,
                          options: Array.isArray(item.options)
                            ? item.options
                            : ["", "", "", ""],
                          correct_index: correctIdx,
                          points: item.points,
                          explanation: solution?.explanation || "",
                          is_active: item.is_active,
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
                </div>

                <div className="options-grid">
                  {(item.options || []).map((opt, oIdx) => (
                    <div
                      key={oIdx}
                      className={`bank-option-pill ${
                        oIdx === correctIdx ? "is-correct" : ""
                      }`}
                    >
                      <strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}
                    </div>
                  ))}
                </div>

                {solution?.explanation && (
                  <div className="cell-sub">
                    <strong>Solución:</strong> {solution.explanation}
                  </div>
                )}
              </article>
            );
          })}
          {filteredQuestions.length === 0 && (
            <p className="subtitle">
              No hay preguntas en el banco con los filtros actuales.
            </p>
          )}
        </div>
      </section>

      {modalQuestion && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>
                {modalQuestion.id
                  ? "Editar pregunta"
                  : "Nueva pregunta de opción múltiple"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalQuestion(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Asignatura *</label>
                  <select
                    value={modalQuestion.course_id}
                    onChange={(e) =>
                      setModalQuestion((p) => ({
                        ...p,
                        course_id: e.target.value,
                      }))
                    }
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.academic_areas?.name || "Área"})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Tema *</label>
                  <input
                    type="text"
                    placeholder="Ej. Ecuaciones cuadráticas"
                    value={modalQuestion.topic}
                    onChange={(e) =>
                      setModalQuestion((p) => ({ ...p, topic: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Nivel de dificultad *</label>
                  <select
                    value={modalQuestion.difficulty}
                    onChange={(e) =>
                      setModalQuestion((p) => ({
                        ...p,
                        difficulty: e.target.value,
                      }))
                    }
                  >
                    {DIFFICULTY_OPTIONS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Puntaje</label>
                  <input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={modalQuestion.points}
                    onChange={(e) =>
                      setModalQuestion((p) => ({
                        ...p,
                        points: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Enunciado de la pregunta *</label>
                <textarea
                  rows={3}
                  value={modalQuestion.prompt}
                  onChange={(e) =>
                    setModalQuestion((p) => ({ ...p, prompt: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label>Alternativas (marca la correcta) *</label>
                <div className="options-grid">
                  {modalQuestion.options.map((opt, idx) => (
                    <div key={idx} className="option-input-row">
                      <input
                        type="radio"
                        name="bank-correct-opt"
                        checked={Number(modalQuestion.correct_index) === idx}
                        onChange={() =>
                          setModalQuestion((p) => ({
                            ...p,
                            correct_index: idx,
                          }))
                        }
                      />
                      <input
                        type="text"
                        placeholder={`Alternativa ${String.fromCharCode(65 + idx)}`}
                        value={opt}
                        onChange={(e) =>
                          setModalQuestion((p) => ({
                            ...p,
                            options: p.options.map((o, oIdx) =>
                              oIdx === idx ? e.target.value : o
                            ),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Explicación / Solucionario</label>
                <textarea
                  rows={2}
                  placeholder="Paso a paso para retroalimentación..."
                  value={modalQuestion.explanation}
                  onChange={(e) =>
                    setModalQuestion((p) => ({
                      ...p,
                      explanation: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalQuestion(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar pregunta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
