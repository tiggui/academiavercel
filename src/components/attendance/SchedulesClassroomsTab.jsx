import { useMemo, useState } from "react";
import {
  MODALITY_OPTIONS,
  detectScheduleConflicts,
  saveClassSchedule,
} from "../../services/academicService";
import { assignClassroomToSchedule } from "../../services/attendanceService";
import { DAYS_OF_WEEK } from "../../services/teacherManagementService";

export default function SchedulesClassroomsTab({
  schedules,
  sections,
  courses,
  teachers,
  classrooms,
  onReload,
}) {
  const [classroomFilter, setClassroomFilter] = useState("all");
  const [modalSchedule, setModalSchedule] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredSchedules = useMemo(() => {
    if (classroomFilter === "all") return schedules;
    if (classroomFilter === "unassigned") {
      return schedules.filter((s) => !s.classroom_id);
    }
    return schedules.filter((s) => s.classroom_id === classroomFilter);
  }, [schedules, classroomFilter]);

  const conflicts = useMemo(() => {
    if (
      !modalSchedule ||
      !modalSchedule.start_time ||
      !modalSchedule.end_time ||
      modalSchedule.end_time <= modalSchedule.start_time
    ) {
      return [];
    }
    return detectScheduleConflicts(modalSchedule, schedules);
  }, [modalSchedule, schedules]);

  async function handleQuickClassroomAssign(schedule, newClassroomId) {
    setError("");
    setFeedback("");

    if (newClassroomId) {
      const candidate = {
        ...schedule,
        classroom_id: newClassroomId,
        modality: "presencial",
      };
      const found = detectScheduleConflicts(candidate, schedules);
      if (found.length > 0) {
        setError(found[0]);
        return;
      }
    }

    setSaving(true);
    try {
      await assignClassroomToSchedule(schedule.id, newClassroomId);
      await onReload();
      setFeedback("Aula actualizada en la programación.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSchedule(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (!modalSchedule.section_id || !modalSchedule.course_id) {
      setError("Selecciona sección y curso.");
      return;
    }
    if (modalSchedule.end_time <= modalSchedule.start_time) {
      setError("La hora de fin debe ser mayor que la de inicio.");
      return;
    }
    if (conflicts.length > 0) {
      setError(conflicts[0]);
      return;
    }

    setSaving(true);
    try {
      await saveClassSchedule(modalSchedule);
      setModalSchedule(null);
      await onReload();
      setFeedback("Clase y aula programadas correctamente.");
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
            <h3>Ocupación de aulas</h3>
            <p className="subtitle">
              Bloques semanales asignados por aula física en todas las sedes.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={sections.length === 0 || courses.length === 0}
            onClick={() => {
              const sec = sections[0];
              setError("");
              setFeedback("");
              setModalSchedule({
                id: null,
                section_id: sec?.id || "",
                course_id: courses[0]?.id || "",
                teacher_id: teachers[0]?.id || "",
                classroom_id: sec?.classroom_id || classrooms[0]?.id || "",
                day_of_week: 1,
                start_time: "08:00",
                end_time: "10:00",
                modality: sec?.modality || "presencial",
                meeting_link: "",
                is_active: true,
                notes: "",
              });
            }}
          >
            + Programar clase
          </button>
        </div>

        <div className="cards-grid">
          {classrooms.map((room) => {
            const roomBlocks = schedules.filter(
              (s) => s.classroom_id === room.id && s.is_active
            );
            return (
              <article key={room.id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <code>{room.code}</code>
                    <h4>{room.name}</h4>
                    <p className="subtitle">
                      {room.campuses?.name || "Sede"} · Capacidad {room.capacity}
                    </p>
                  </div>
                  <span className="pill">{roomBlocks.length} bloques</span>
                </div>
                <div className="chips-wrap">
                  {roomBlocks.map((b) => {
                    const day =
                      DAYS_OF_WEEK.find(
                        (d) => d.value === Number(b.day_of_week)
                      )?.label || b.day_of_week;
                    return (
                      <span key={b.id} className="chip">
                        {day.slice(0, 3)} {b.start_time.slice(0, 5)}–
                        {b.end_time.slice(0, 5)} · {b.academic_courses?.name}
                      </span>
                    );
                  })}
                  {roomBlocks.length === 0 && (
                    <span className="subtitle">Sin clases asignadas</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={classroomFilter}
              onChange={(e) => setClassroomFilter(e.target.value)}
            >
              <option value="all">Todas las aulas y virtuales</option>
              <option value="unassigned">Sin aula asignada / Virtual</option>
              {classrooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.name} ({r.campuses?.name})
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
                <th>Día y horario</th>
                <th>Curso / Sección</th>
                <th>Docente</th>
                <th>Modalidad</th>
                <th>Asignación de aula</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchedules.map((sch) => {
                const dayLabel =
                  DAYS_OF_WEEK.find((d) => d.value === Number(sch.day_of_week))
                    ?.label || sch.day_of_week;
                return (
                  <tr key={sch.id}>
                    <td>
                      <strong>{dayLabel}</strong>
                      <div className="cell-sub">
                        {sch.start_time.slice(0, 5)} –{" "}
                        {sch.end_time.slice(0, 5)}
                      </div>
                    </td>
                    <td>
                      <strong>{sch.academic_courses?.name}</strong>
                      <div className="cell-sub">
                        {sch.academic_sections?.name} ·{" "}
                        {sch.academic_sections?.shift}
                      </div>
                    </td>
                    <td>{sch.teachers?.full_name || "Por asignar"}</td>
                    <td>
                      <span
                        className={`badge ${
                          sch.modality === "virtual"
                            ? "badge-planned"
                            : "badge-current"
                        }`}
                      >
                        {sch.modality}
                      </span>
                    </td>
                    <td>
                      <select
                        className="inline-select"
                        disabled={saving}
                        value={sch.classroom_id || ""}
                        onChange={(e) =>
                          handleQuickClassroomAssign(sch, e.target.value)
                        }
                      >
                        <option value="">Virtual / Sin aula física</option>
                        {classrooms.map((room) => (
                          <option key={room.id} value={room.id}>
                            {room.code} · {room.name} ({room.capacity} cupos)
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
              {filteredSchedules.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    No hay clases programadas para el filtro actual.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalSchedule && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>Programar clase y asignar aula</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalSchedule(null)}
              >
                Cerrar
              </button>
            </header>

            {conflicts.length > 0 && (
              <div className="alert alert-warning">
                <strong>Cruce detectado:</strong> {conflicts[0]}
              </div>
            )}

            <form className="registration-form" onSubmit={handleSaveSchedule}>
              <div className="field-row">
                <div className="field">
                  <label>Sección *</label>
                  <select
                    value={modalSchedule.section_id}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        section_id: e.target.value,
                      }))
                    }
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
                        {c.name}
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
                        {t.full_name}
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
                  <label>Día</label>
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
                <div className="field">
                  <label>Aula</label>
                  <select
                    disabled={modalSchedule.modality === "virtual"}
                    value={modalSchedule.classroom_id}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        classroom_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin aula física</option>
                    {classrooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} · {r.name}
                      </option>
                    ))}
                  </select>
                </div>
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
                  disabled={saving || conflicts.length > 0}
                >
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
