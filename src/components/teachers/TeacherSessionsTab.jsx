import { useState } from "react";
import {
  SESSION_STATUS_OPTIONS,
  deleteTeacherClassSession,
  saveTeacherClassSession,
} from "../../services/teacherManagementService";
import ClassResourceLinksEditor from "../schedules/ClassResourceLinksEditor";

export default function TeacherSessionsTab({
  teacherId,
  courses,
  sessions,
  classrooms,
  workload,
  allowDelete = true,
  onReload,
}) {
  const [modalSession, setModalSession] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  function openNewModal() {
    setError("");
    setFeedback("");
    setModalSession({
      id: null,
      teacher_course_id: courses[0]?.id || "",
      classroom_id: classrooms[0]?.id || "",
      session_date: new Date().toISOString().slice(0, 10),
      start_time: "08:00",
      end_time: "10:00",
      topic: "",
      attendance_count: "",
      delivery_mode: "presencial",
      session_status: "dictada",
      recording_url: "",
      resources: [],
      observations: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalSession.topic.trim()) {
      setError("El tema dictado es obligatorio.");
      return;
    }
    if (modalSession.end_time <= modalSession.start_time) {
      setError("La hora de fin debe ser posterior a la hora de inicio.");
      return;
    }

    setSaving(true);
    try {
      await saveTeacherClassSession(teacherId, modalSession);
      setModalSession(null);
      await onReload();
      setFeedback("Sesión de clase registrada en el historial.");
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
      await deleteTeacherClassSession(item.id);
      await onReload();
      setFeedback("Registro de clase eliminado.");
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
          <h3>Historial de clases dictadas</h3>
          <p className="subtitle">
            {workload.taughtSessionsCount} clases dictadas ·{" "}
            {workload.totalTaughtHours} horas acumuladas
          </p>
        </div>
        <button
          type="button"
          className="btn-primary btn-compact"
          onClick={openNewModal}
        >
          + Registrar clase dictada
        </button>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Fecha y hora</th>
              <th>Curso / Aula</th>
              <th>Tema dictado</th>
              <th>Duración</th>
              <th>Asistencia</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((ses) => (
              <tr key={ses.id}>
                <td>
                  <strong>{ses.session_date}</strong>
                  <div className="cell-sub">
                    {ses.start_time.slice(0, 5)} – {ses.end_time.slice(0, 5)}
                  </div>
                </td>
                <td>
                  <div>{ses.teacher_courses?.course_name || "Sesión general"}</div>
                  <div className="cell-sub">
                    {ses.classrooms?.name || ses.delivery_mode}
                  </div>
                </td>
                <td>
                  <strong>{ses.topic}</strong>
                  {ses.observations && (
                    <div className="cell-sub">{ses.observations}</div>
                  )}
                  {(ses.recording_url ||
                    (Array.isArray(ses.resources) && ses.resources.length > 0)) && (
                    <div className="chips-wrap" style={{ marginTop: "0.35rem" }}>
                      {ses.recording_url && (
                        <a
                          href={ses.recording_url}
                          target="_blank"
                          rel="noreferrer"
                          className="chip"
                        >
                          Grabación
                        </a>
                      )}
                      {(ses.resources || []).map((r, idx) => (
                        <a
                          key={idx}
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="chip"
                        >
                          {r.title} ({r.type})
                        </a>
                      ))}
                    </div>
                  )}
                </td>
                <td>{ses.duration_hours ?? "—"} h</td>
                <td>
                  {ses.attendance_count !== null &&
                  ses.attendance_count !== undefined
                    ? `${ses.attendance_count} est.`
                    : "—"}
                </td>
                <td>
                  <span
                    className={`badge ${
                      ses.session_status === "dictada"
                        ? "badge-active"
                        : ses.session_status === "cancelada"
                        ? "badge-suspended"
                        : "badge-current"
                    }`}
                  >
                    {SESSION_STATUS_OPTIONS.find(
                      (o) => o.value === ses.session_status
                    )?.label || ses.session_status}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() =>
                        setModalSession({
                          ...ses,
                          teacher_course_id: ses.teacher_course_id || "",
                          classroom_id: ses.classroom_id || "",
                          start_time: ses.start_time.slice(0, 5),
                          end_time: ses.end_time.slice(0, 5),
                          attendance_count: ses.attendance_count ?? "",
                          recording_url: ses.recording_url || "",
                          resources: Array.isArray(ses.resources)
                            ? ses.resources
                            : [],
                          observations: ses.observations || "",
                        })
                      }
                    >
                      Editar
                    </button>
                    {allowDelete && (
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDelete(ses)}
                      >
                        Eliminar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {sessions.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-cell">
                  Aún no hay clases dictadas registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalSession && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalSession.id
                  ? "Editar sesión de clase"
                  : "Registrar clase dictada"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalSession(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Curso</label>
                  <select
                    value={modalSession.teacher_course_id}
                    onChange={(e) =>
                      setModalSession((p) => ({
                        ...p,
                        teacher_course_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sesión general / Tutoría</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code} · {c.course_name} ({c.group_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Aula</label>
                  <select
                    value={modalSession.classroom_id}
                    onChange={(e) =>
                      setModalSession((p) => ({
                        ...p,
                        classroom_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin aula / Virtual</option>
                    {classrooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.code} · {room.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Fecha *</label>
                  <input
                    type="date"
                    value={modalSession.session_date}
                    onChange={(e) =>
                      setModalSession((p) => ({
                        ...p,
                        session_date: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Asistentes</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Ej. 22"
                    value={modalSession.attendance_count}
                    onChange={(e) =>
                      setModalSession((p) => ({
                        ...p,
                        attendance_count: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Hora inicio *</label>
                  <input
                    type="time"
                    value={modalSession.start_time}
                    onChange={(e) =>
                      setModalSession((p) => ({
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
                    value={modalSession.end_time}
                    onChange={(e) =>
                      setModalSession((p) => ({
                        ...p,
                        end_time: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Tema dictado *</label>
                <input
                  type="text"
                  placeholder="Ej. Hooks personalizados y manejo de estado global"
                  value={modalSession.topic}
                  onChange={(e) =>
                    setModalSession((p) => ({ ...p, topic: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Modalidad</label>
                  <select
                    value={modalSession.delivery_mode}
                    onChange={(e) =>
                      setModalSession((p) => ({
                        ...p,
                        delivery_mode: e.target.value,
                      }))
                    }
                  >
                    <option value="presencial">Presencial</option>
                    <option value="virtual">Virtual</option>
                    <option value="hibrida">Híbrida</option>
                  </select>
                </div>
                <div className="field">
                  <label>Estado de la sesión</label>
                  <select
                    value={modalSession.session_status}
                    onChange={(e) =>
                      setModalSession((p) => ({
                        ...p,
                        session_status: e.target.value,
                      }))
                    }
                  >
                    {SESSION_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Enlace de grabación de la clase (opcional)</label>
                <input
                  type="url"
                  placeholder="https://youtube.com/... o Google Drive"
                  value={modalSession.recording_url || ""}
                  onChange={(e) =>
                    setModalSession((p) => ({
                      ...p,
                      recording_url: e.target.value,
                    }))
                  }
                />
              </div>

              <ClassResourceLinksEditor
                resources={modalSession.resources || []}
                onChange={(nextResources) =>
                  setModalSession((p) => ({ ...p, resources: nextResources }))
                }
              />

              <div className="field">
                <label>Observaciones</label>
                <textarea
                  rows={2}
                  value={modalSession.observations}
                  onChange={(e) =>
                    setModalSession((p) => ({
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
                  onClick={() => setModalSession(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar sesión"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
