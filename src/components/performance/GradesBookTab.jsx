import { useMemo, useState } from "react";
import {
  GRADE_TYPE_OPTIONS,
  deleteStudentGrade,
  saveStudentGrade,
} from "../../services/performanceService";

export default function GradesBookTab({
  unifiedItems,
  rawGrades,
  students,
  sections,
  courses,
  periods,
  currentUserId,
  onReload,
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [studentFilter, setStudentFilter] = useState("all");
  const [modalGrade, setModalGrade] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredItems = useMemo(() => {
    return unifiedItems.filter((item) => {
      const matchType =
        typeFilter === "all" || item.grade_type === typeFilter;
      const matchCourse =
        courseFilter === "all" || item.course_id === courseFilter;
      const matchStudent =
        studentFilter === "all" || item.student_id === studentFilter;
      return matchType && matchCourse && matchStudent;
    });
  }, [unifiedItems, typeFilter, courseFilter, studentFilter]);

  function openNewModal() {
    const currentPeriod = periods.find((p) => p.is_current) || periods[0];
    setError("");
    setFeedback("");
    setModalGrade({
      id: null,
      student_id: students[0]?.id || "",
      section_id: sections[0]?.id || "",
      course_id: courses[0]?.id || "",
      academic_period_id: currentPeriod?.id || "",
      grade_type: "practica",
      title: "",
      topic: "",
      evaluation_date: new Date().toISOString().slice(0, 10),
      score: "",
      max_score: 20,
      weight: 1,
      observations: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (
      !modalGrade.student_id ||
      !modalGrade.course_id ||
      !modalGrade.title.trim() ||
      modalGrade.score === ""
    ) {
      setError("Estudiante, asignatura, título y nota son obligatorios.");
      return;
    }
    if (
      Number(modalGrade.score) < 0 ||
      Number(modalGrade.score) > Number(modalGrade.max_score)
    ) {
      setError(
        `La nota debe estar entre 0 y ${modalGrade.max_score}.`
      );
      return;
    }

    setSaving(true);
    try {
      await saveStudentGrade(modalGrade, currentUserId);
      setModalGrade(null);
      await onReload();
      setFeedback("Nota registrada correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(rawId) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteStudentGrade(rawId);
      await onReload();
      setFeedback("Nota eliminada.");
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
            <h3>Registro consolidado de notas (Prácticas y Exámenes)</h3>
            <p className="subtitle">
              Integra notas registradas manualmente, evaluaciones del LMS y simulacros en escala 0–20.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={students.length === 0 || courses.length === 0}
            onClick={openNewModal}
          >
            + Registrar nota
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">Prácticas y exámenes</option>
              {GRADE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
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
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
            >
              <option value="all">Todos los estudiantes</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.student_code})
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
                <th>Fecha</th>
                <th>Estudiante</th>
                <th>Tipo / Evaluación</th>
                <th>Asignatura / Tema</th>
                <th>Origen</th>
                <th>Nota (0–20)</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const raw =
                  item.source === "registro_notas"
                    ? rawGrades.find((g) => g.id === item.rawId)
                    : null;
                return (
                  <tr key={item.id}>
                    <td>{item.date || "—"}</td>
                    <td>
                      <strong>{item.student_name}</strong>
                      <div className="cell-sub">
                        <code>{item.student_code}</code> · {item.section_name}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.grade_type === "examen"
                            ? "badge-current"
                            : "badge-planned"
                        }`}
                      >
                        {item.grade_type === "examen" ? "Examen" : "Práctica"}
                      </span>
                      <div style={{ marginTop: 4 }}>
                        <strong>{item.title}</strong>
                      </div>
                    </td>
                    <td>
                      <div>{item.course_name}</div>
                      {item.topic && (
                        <div className="cell-sub">Tema: {item.topic}</div>
                      )}
                    </td>
                    <td>
                      <span className="pill">{item.source}</span>
                    </td>
                    <td>
                      <strong>{item.normalized20} / 20</strong>
                      <div className="cell-sub">
                        {item.score}/{item.max_score} ({item.percentage}%)
                      </div>
                    </td>
                    <td>
                      {raw ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-secondary btn-xs"
                            onClick={() =>
                              setModalGrade({
                                ...raw,
                                section_id: raw.section_id || "",
                                academic_period_id:
                                  raw.academic_period_id || "",
                                topic: raw.topic || "",
                                observations: raw.observations || "",
                              })
                            }
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn-danger btn-xs"
                            disabled={saving}
                            onClick={() => handleDelete(raw.id)}
                          >
                            Eliminar
                          </button>
                        </div>
                      ) : (
                        <span className="muted-inline">Automática</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    No hay notas registradas con los filtros actuales.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalGrade && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>
                {modalGrade.id
                  ? "Editar nota"
                  : "Registrar nota de práctica o examen"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalGrade(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Estudiante *</label>
                  <select
                    value={modalGrade.student_id}
                    onChange={(e) =>
                      setModalGrade((p) => ({
                        ...p,
                        student_id: e.target.value,
                      }))
                    }
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.student_code} · {s.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Tipo de evaluación *</label>
                  <select
                    value={modalGrade.grade_type}
                    onChange={(e) =>
                      setModalGrade((p) => ({
                        ...p,
                        grade_type: e.target.value,
                      }))
                    }
                  >
                    {GRADE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Asignatura *</label>
                  <select
                    value={modalGrade.course_id}
                    onChange={(e) =>
                      setModalGrade((p) => ({
                        ...p,
                        course_id: e.target.value,
                      }))
                    }
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Sección</label>
                  <select
                    value={modalGrade.section_id}
                    onChange={(e) =>
                      setModalGrade((p) => ({
                        ...p,
                        section_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin sección</option>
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
                  <label>Título de la evaluación *</label>
                  <input
                    type="text"
                    placeholder="Ej. Práctica Calificada 2"
                    value={modalGrade.title}
                    onChange={(e) =>
                      setModalGrade((p) => ({ ...p, title: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Tema evaluado (para análisis de temas débiles)</label>
                  <input
                    type="text"
                    placeholder="Ej. Factorización / Estequiometría"
                    value={modalGrade.topic}
                    onChange={(e) =>
                      setModalGrade((p) => ({ ...p, topic: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Nota obtenida *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={modalGrade.score}
                    onChange={(e) =>
                      setModalGrade((p) => ({ ...p, score: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Nota máxima</label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    value={modalGrade.max_score}
                    onChange={(e) =>
                      setModalGrade((p) => ({
                        ...p,
                        max_score: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Fecha de evaluación</label>
                  <input
                    type="date"
                    value={modalGrade.evaluation_date}
                    onChange={(e) =>
                      setModalGrade((p) => ({
                        ...p,
                        evaluation_date: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Peso</label>
                  <input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={modalGrade.weight}
                    onChange={(e) =>
                      setModalGrade((p) => ({ ...p, weight: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Observaciones</label>
                <textarea
                  rows={2}
                  value={modalGrade.observations}
                  onChange={(e) =>
                    setModalGrade((p) => ({
                      ...p,
                      observations: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalGrade(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar nota"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
