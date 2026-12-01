import { useState } from "react";
import {
  DAYS_OF_WEEK,
  computeBlockDurationHours,
  deleteTeacherSchedule,
  saveTeacherSchedule,
} from "../../services/teacherManagementService";

export default function TeacherSchedulesTab({
  teacherId,
  courses,
  schedules,
  classrooms,
  onReload,
}) {
  const [modalSchedule, setModalSchedule] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  function openNewModal() {
    setError("");
    setFeedback("");
    setModalSchedule({
      id: null,
      teacher_course_id: courses[0]?.id || "",
      classroom_id: classrooms[0]?.id || "",
      day_of_week: 1,
      start_time: "08:00",
      end_time: "10:00",
      is_active: true,
      notes: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalSchedule.teacher_course_id) {
      setError("Selecciona un curso asignado para programar el horario.");
      return;
    }
    if (modalSchedule.end_time <= modalSchedule.start_time) {
      setError("La hora de finalización debe ser posterior a la hora de inicio.");
      return;
    }

    setSaving(true);
    try {
      await saveTeacherSchedule(teacherId, modalSchedule);
      setModalSchedule(null);
      await onReload();
      setFeedback("Bloque de horario guardado correctamente.");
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
      await deleteTeacherSchedule(item.id);
      await onReload();
      setFeedback("Bloque horario eliminado.");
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
          <h3>Horarios de enseñanza</h3>
          <p className="subtitle">
            Franjas semanales por día, curso y aula asignada.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary btn-compact"
          disabled={courses.length === 0}
          onClick={openNewModal}
        >
          + Agregar horario
        </button>
      </div>

      {courses.length === 0 && (
        <div className="alert alert-info">
          Primero asigna al menos un curso en la pestaña{" "}
          <strong>Cursos y carga horaria</strong> para programar bloques de horario.
        </div>
      )}

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Día</th>
              <th>Franja horaria</th>
              <th>Duración</th>
              <th>Curso</th>
              <th>Aula / Sede</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((sch) => {
              const dayName =
                DAYS_OF_WEEK.find((d) => d.value === Number(sch.day_of_week))
                  ?.label || sch.day_of_week;
              const hours = computeBlockDurationHours(
                sch.start_time,
                sch.end_time
              );

              return (
                <tr key={sch.id}>
                  <td>
                    <strong>{dayName}</strong>
                  </td>
                  <td>
                    {sch.start_time.slice(0, 5)} – {sch.end_time.slice(0, 5)}
                  </td>
                  <td>{hours} h</td>
                  <td>
                    <strong>{sch.teacher_courses?.course_name || "—"}</strong>
                    <div className="cell-sub">
                      <code>{sch.teacher_courses?.course_code}</code> · Grupo{" "}
                      {sch.teacher_courses?.group_code}
                    </div>
                  </td>
                  <td>
                    {sch.classrooms ? (
                      <>
                        <div>
                          {sch.classrooms.name} ({sch.classrooms.code})
                        </div>
                        <div className="cell-sub">
                          {sch.classrooms.campuses?.name || ""}
                        </div>
                      </>
                    ) : (
                      "Por definir"
                    )}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        sch.is_active ? "badge-active" : "badge-inactive"
                      }`}
                    >
                      {sch.is_active ? "Vigente" : "Inactivo"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setModalSchedule({
                            ...sch,
                            classroom_id: sch.classroom_id || "",
                            start_time: sch.start_time.slice(0, 5),
                            end_time: sch.end_time.slice(0, 5),
                            notes: sch.notes || "",
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDelete(sch)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {schedules.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-cell">
                  No hay bloques horarios configurados para este docente.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalSchedule && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalSchedule.id
                  ? "Editar bloque horario"
                  : "Nuevo bloque horario"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalSchedule(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field">
                <label>Curso asignado *</label>
                <select
                  value={modalSchedule.teacher_course_id}
                  onChange={(e) =>
                    setModalSchedule((p) => ({
                      ...p,
                      teacher_course_id: e.target.value,
                    }))
                  }
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.course_code} · {c.course_name} ({c.group_code})
                    </option>
                  ))}
                </select>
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
                <div className="field">
                  <label>Aula</label>
                  <select
                    value={modalSchedule.classroom_id}
                    onChange={(e) =>
                      setModalSchedule((p) => ({
                        ...p,
                        classroom_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin aula asignada</option>
                    {classrooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.code} · {room.name} (
                        {room.campuses?.name || "Sede"})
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
                <span>Horario activo en la programación semanal</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalSchedule(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar horario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
