import { useMemo, useState } from "react";
import {
  MODALITY_OPTIONS,
  SHIFT_OPTIONS,
  deleteClassSchedule,
  detectScheduleConflicts,
  saveClassSchedule,
} from "../../services/academicService";
import { DAYS_OF_WEEK } from "../../services/teacherManagementService";
import ClassResourceLinksEditor from "../schedules/ClassResourceLinksEditor";

export default function ClassSchedulingTab({
  sections,
  courses,
  teachers,
  classrooms,
  schedules,
  onReload,
}) {
  const [sectionFilter, setSectionFilter] = useState("all");
  const [shiftFilter, setShiftFilter] = useState("all");
  const [modalityFilter, setModalityFilter] = useState("all");
  const [viewMode, setViewMode] = useState("board");

  const [modalSchedule, setModalSchedule] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredSchedules = useMemo(() => {
    return schedules.filter((item) => {
      const matchSection =
        sectionFilter === "all" || item.section_id === sectionFilter;
      const matchShift =
        shiftFilter === "all" || item.academic_sections?.shift === shiftFilter;
      const matchModality =
        modalityFilter === "all" || item.modality === modalityFilter;
      return matchSection && matchShift && matchModality;
    });
  }, [schedules, sectionFilter, shiftFilter, modalityFilter]);

  const activeConflicts = useMemo(() => {
    if (!modalSchedule) return [];
    if (
      !modalSchedule.start_time ||
      !modalSchedule.end_time ||
      modalSchedule.end_time <= modalSchedule.start_time
    ) {
      return [];
    }
    return detectScheduleConflicts(modalSchedule, schedules);
  }, [modalSchedule, schedules]);

  function openNewModal(defaultDay = 1) {
    const defaultSection =
      (sectionFilter !== "all"
        ? sections.find((s) => s.id === sectionFilter)
        : sections[0]) || null;

    const shiftDefaultTimes =
      defaultSection?.shift === "tarde"
        ? { start: "14:00", end: "16:00" }
        : defaultSection?.shift === "noche"
        ? { start: "18:30", end: "20:30" }
        : { start: "08:00", end: "10:00" };

    setError("");
    setFeedback("");
    setModalSchedule({
      id: null,
      section_id: defaultSection?.id || "",
      course_id: courses[0]?.id || "",
      teacher_id: teachers[0]?.id || "",
      classroom_id: defaultSection?.classroom_id || classrooms[0]?.id || "",
      day_of_week: defaultDay,
      start_time: shiftDefaultTimes.start,
      end_time: shiftDefaultTimes.end,
      modality: defaultSection?.modality || "presencial",
      meeting_link: "",
      resources: [],
      is_active: true,
      notes: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalSchedule.section_id || !modalSchedule.course_id) {
      setError("Selecciona sección y curso para programar la clase.");
      return;
    }
    if (modalSchedule.end_time <= modalSchedule.start_time) {
      setError("La hora de fin debe ser posterior a la hora de inicio.");
      return;
    }
    if (activeConflicts.length > 0) {
      setError(activeConflicts[0]);
      return;
    }

    setSaving(true);
    try {
      await saveClassSchedule(modalSchedule);
      setModalSchedule(null);
      await onReload();
      setFeedback("Clase programada correctamente.");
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
      await deleteClassSchedule(item.id);
      await onReload();
      setFeedback("Bloque de clase eliminado.");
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
            <h3>Programación de clases</h3>
            <p className="subtitle">
              Asigna cursos, profesores, aulas y enlaces virtuales sin cruces de horario.
            </p>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className={`btn-secondary btn-compact ${
                viewMode === "board" ? "is-selected-btn" : ""
              }`}
              onClick={() =>
                setViewMode((prev) => (prev === "board" ? "table" : "board"))
              }
            >
              {viewMode === "board" ? "Ver en tabla" : "Ver tablero semanal"}
            </button>
            <button
              type="button"
              className="btn-primary btn-compact"
              disabled={sections.length === 0 || courses.length === 0}
              onClick={() => openNewModal(1)}
            >
              + Programar clase
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
            >
              <option value="all">Todas las secciones</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.shift} · {s.modality})
                </option>
              ))}
            </select>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
            >
              <option value="all">Todos los turnos</option>
              {SHIFT_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              value={modalityFilter}
              onChange={(e) => setModalityFilter(e.target.value)}
            >
              <option value="all">Todas las modalidades</option>
              {MODALITY_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {viewMode === "board" ? (
          <div className="schedule-board">
            {DAYS_OF_WEEK.slice(0, 6).map((day) => {
              const dayItems = filteredSchedules.filter(
                (item) => Number(item.day_of_week) === day.value
              );
              return (
                <div key={day.value} className="schedule-day-col">
                  <div className="schedule-day-head">
                    <strong>{day.label}</strong>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => openNewModal(day.value)}
                    >
                      +
                    </button>
                  </div>

                  <div className="schedule-day-list">
                    {dayItems.map((item) => (
                      <article
                        key={item.id}
                        className="schedule-card"
                        style={{
                          borderLeftColor:
                            item.academic_courses?.academic_areas?.color_hex ||
                            "#3b82f6",
                        }}
                      >
                        <div className="schedule-time">
                          {item.start_time.slice(0, 5)} –{" "}
                          {item.end_time.slice(0, 5)}
                        </div>
                        <strong>{item.academic_courses?.name}</strong>
                        <div className="cell-sub">
                          {item.academic_sections?.name} ·{" "}
                          {item.academic_sections?.shift}
                        </div>
                        <div className="cell-sub">
                          Prof. {item.teachers?.full_name || "Por asignar"}
                        </div>
                        <div className="cell-sub">
                          {item.modality === "virtual"
                            ? "Modalidad virtual"
                            : item.classrooms
                            ? `Aula ${item.classrooms.code}`
                            : "Aula por definir"}
                        </div>
                        <div className="row-actions" style={{ marginTop: 6 }}>
                          <button
                            type="button"
                            className="btn-secondary btn-xs"
                            onClick={() =>
                              setModalSchedule({
                                ...item,
                                teacher_id: item.teacher_id || "",
                                classroom_id: item.classroom_id || "",
                                start_time: item.start_time.slice(0, 5),
                                end_time: item.end_time.slice(0, 5),
                                meeting_link: item.meeting_link || "",
                                resources: Array.isArray(item.resources)
                                  ? item.resources
                                  : [],
                                notes: item.notes || "",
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
                            Quitar
                          </button>
                        </div>
                      </article>
                    ))}
                    {dayItems.length === 0 && (
                      <p className="schedule-empty">Sin clases</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Día / Horario</th>
                  <th>Curso / Área</th>
                  <th>Sección / Turno</th>
                  <th>Docente</th>
                  <th>Modalidad / Aula</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredSchedules.map((item) => {
                  const dayLabel =
                    DAYS_OF_WEEK.find(
                      (d) => d.value === Number(item.day_of_week)
                    )?.label || item.day_of_week;
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{dayLabel}</strong>
                        <div className="cell-sub">
                          {item.start_time.slice(0, 5)} –{" "}
                          {item.end_time.slice(0, 5)}
                        </div>
                      </td>
                      <td>
                        <strong>{item.academic_courses?.name}</strong>
                        <div className="cell-sub">
                          {item.academic_courses?.academic_areas?.name}
                        </div>
                      </td>
                      <td>
                        <div>{item.academic_sections?.name}</div>
                        <div className="cell-sub">
                          Turno {item.academic_sections?.shift}
                        </div>
                      </td>
                      <td>{item.teachers?.full_name || "Por asignar"}</td>
                      <td>
                        <div>{item.modality}</div>
                        <div className="cell-sub">
                          {item.modality === "virtual"
                            ? item.meeting_link || "Enlace pendiente"
                            : item.classrooms?.name || "Sin aula"}
                        </div>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-secondary btn-xs"
                            onClick={() =>
                              setModalSchedule({
                                ...item,
                                teacher_id: item.teacher_id || "",
                                classroom_id: item.classroom_id || "",
                                start_time: item.start_time.slice(0, 5),
                                end_time: item.end_time.slice(0, 5),
                                meeting_link: item.meeting_link || "",
                                resources: Array.isArray(item.resources)
                                  ? item.resources
                                  : [],
                                notes: item.notes || "",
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
                  );
                })}
                {filteredSchedules.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      No hay clases programadas todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalSchedule && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalSchedule.id
                  ? "Editar clase programada"
                  : "Programar nueva clase"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalSchedule(null)}
              >
                Cerrar
              </button>
            </header>

            {activeConflicts.length > 0 && (
              <div className="alert alert-warning">
                <strong>Cruce detectado:</strong> {activeConflicts[0]}
              </div>
            )}

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Sección *</label>
                  <select
                    value={modalSchedule.section_id}
                    onChange={(e) => {
                      const sec = sections.find((s) => s.id === e.target.value);
                      setModalSchedule((p) => ({
                        ...p,
                        section_id: e.target.value,
                        modality: sec ? sec.modality : p.modality,
                        classroom_id: sec?.classroom_id || p.classroom_id,
                      }));
                    }}
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.shift} · {s.modality})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Curso *</label>
                  <select
                    value={modalSchedule.course_id}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        course_id: e.target.value,
                      }))
                    }
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.academic_areas?.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Profesor</label>
                  <select
                    value={modalSchedule.teacher_id}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        teacher_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Por asignar</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name} ({t.specialty})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Modalidad</label>
                  <select
                    value={modalSchedule.modality}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        modality: e.target.value,
                      }))
                    }
                  >
                    {MODALITY_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Día de la semana *</label>
                  <select
                    value={modalSchedule.day_of_week}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        day_of_week: Number(e.target.value),
                      }))
                    }
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                {modalSchedule.modality === "presencial" ? (
                  <div className="field">
                    <label>Aula presencial</label>
                    <select
                      value={modalSchedule.classroom_id}
                      onChange={(e) =>
                        setModalSchedule((p) => ({
                          ...p,
                          classroom_id: e.target.value,
                        }))
                      }
                    >
                      <option value="">Por definir</option>
                      {classrooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} · {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="field">
                    <label>Enlace de sala virtual</label>
                    <input
                      type="url"
                      placeholder="https://meet.google.com/..."
                      value={modalSchedule.meeting_link}
                      onChange={(e) =>
                        setModalSchedule((p) => ({
                          ...p,
                          meeting_link: e.target.value,
                        }))
                      }
                    />
                  </div>
                )}
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Hora inicio *</label>
                  <input
                    type="time"
                    value={modalSchedule.start_time}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        start_time: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Hora fin *</label>
                  <input
                    type="time"
                    value={modalSchedule.end_time}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        end_time: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Observaciones</label>
                <input
                  type="text"
                  value={modalSchedule.notes}
                  onChange={(e) =>
                    setModalSchedule((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              <ClassResourceLinksEditor
                resources={modalSchedule.resources || []}
                onChange={(nextResources) =>
                  setModalSchedule((p) => ({ ...p, resources: nextResources }))
                }
              />

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(modalSchedule.is_active)}
                  onChange={(e) =>
                    setModalSchedule((p) => ({
                      ...p,
                      is_active: e.target.checked,
                    }))
                  }
                />
                <span>Clase activa en el horario semanal</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalSchedule(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving || activeConflicts.length > 0}
                >
                  {saving ? "Guardando..." : "Guardar clase"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
