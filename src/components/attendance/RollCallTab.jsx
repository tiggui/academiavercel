import { useEffect, useMemo, useState } from "react";
import {
  ATTENDANCE_STATUS_OPTIONS,
  TEACHER_ATTENDANCE_OPTIONS,
  deleteAttendanceSession,
  saveAttendanceSession,
  saveRollCallBatch,
} from "../../services/attendanceService";

export default function RollCallTab({
  sessions,
  records,
  schedules,
  sections,
  courses,
  teachers,
  classrooms,
  enrollments,
  currentUserId,
  onReload,
}) {
  const [selectedSessionId, setSelectedSessionId] = useState(
    sessions[0]?.id || null
  );
  const [rollDraft, setRollDraft] = useState([]);
  const [sessionModal, setSessionModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!selectedSessionId && sessions.length > 0) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [sessions, selectedSessionId]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId]
  );

  // Construye la lista de estudiantes matriculados en la sección + sus marcas actuales
  useEffect(() => {
    if (!activeSession) {
      setRollDraft([]);
      return;
    }

    const sectionEnrollments = enrollments.filter(
      (e) => e.section_id === activeSession.section_id
    );
    const existingForSession = records.filter(
      (r) => r.attendance_session_id === activeSession.id
    );

    const byStudentId = new Map();
    for (const enr of sectionEnrollments) {
      const existing = existingForSession.find(
        (r) => r.student_id === enr.student_id
      );
      byStudentId.set(enr.student_id, {
        student_id: enr.student_id,
        enrollment_id: enr.id,
        student_code: enr.students?.student_code || "—",
        full_name: enr.students?.full_name || "Estudiante",
        email: enr.students?.email || "",
        status: existing?.status || "presente",
        arrival_time: existing?.arrival_time?.slice(0, 5) || "",
        late_minutes: existing?.late_minutes ?? 0,
        justification_reason: existing?.justification_reason || "",
        justification_document_ref: existing?.justification_document_ref || "",
        justification_status: existing?.justification_status || "no_aplica",
        notes: existing?.notes || "",
      });
    }

    // Incluye registros existentes aunque la matrícula haya cambiado de sección luego
    for (const rec of existingForSession) {
      if (!byStudentId.has(rec.student_id)) {
        byStudentId.set(rec.student_id, {
          student_id: rec.student_id,
          enrollment_id: rec.enrollment_id || null,
          student_code: rec.students?.student_code || "—",
          full_name: rec.students?.full_name || "Estudiante",
          email: rec.students?.email || "",
          status: rec.status,
          arrival_time: rec.arrival_time?.slice(0, 5) || "",
          late_minutes: rec.late_minutes ?? 0,
          justification_reason: rec.justification_reason || "",
          justification_document_ref: rec.justification_document_ref || "",
          justification_status: rec.justification_status || "no_aplica",
          notes: rec.notes || "",
        });
      }
    }

    setRollDraft(Array.from(byStudentId.values()));
  }, [activeSession, enrollments, records]);

  function openNewSessionModal() {
    const firstSchedule = schedules[0];
    setError("");
    setFeedback("");
    setSessionModal({
      id: null,
      class_schedule_id: firstSchedule?.id || "",
      section_id: firstSchedule?.section_id || sections[0]?.id || "",
      course_id: firstSchedule?.course_id || courses[0]?.id || "",
      teacher_id: firstSchedule?.teacher_id || teachers[0]?.id || "",
      classroom_id: firstSchedule?.classroom_id || classrooms[0]?.id || "",
      session_date: new Date().toISOString().slice(0, 10),
      start_time: firstSchedule?.start_time?.slice(0, 5) || "08:00",
      end_time: firstSchedule?.end_time?.slice(0, 5) || "10:00",
      teacher_attendance_status: "presente",
      teacher_late_minutes: 0,
      topic: "",
      notes: "",
    });
  }

  async function handleSaveSession(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (!sessionModal.section_id || !sessionModal.session_date) {
      setError("Selecciona sección y fecha de la clase.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAttendanceSession(sessionModal, currentUserId);
      setSessionModal(null);
      await onReload();
      setSelectedSessionId(saved.id);
      setFeedback("Sesión de asistencia guardada.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSession(session) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteAttendanceSession(session.id);
      if (selectedSessionId === session.id) {
        setSelectedSessionId(null);
      }
      await onReload();
      setFeedback("Sesión eliminada.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRollCall() {
    if (!activeSession || rollDraft.length === 0) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await saveRollCallBatch(activeSession.id, rollDraft, currentUserId);
      await onReload();
      setFeedback(
        `Asistencia guardada para ${rollDraft.length} estudiantes.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="roles-layout">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Sesiones de clase</h3>
              <p className="subtitle">{sessions.length} sesiones registradas</p>
            </div>
            <button
              type="button"
              className="btn-primary btn-xs"
              disabled={sections.length === 0}
              onClick={openNewSessionModal}
            >
              + Nueva sesión
            </button>
          </div>

          <div className="role-list">
            {sessions.map((ses) => (
              <div
                key={ses.id}
                className={`role-item ${
                  selectedSessionId === ses.id ? "is-selected" : ""
                }`}
              >
                <button
                  type="button"
                  className="role-select-btn"
                  onClick={() => {
                    setSelectedSessionId(ses.id);
                    setFeedback("");
                  }}
                >
                  <strong>
                    {ses.session_date} ·{" "}
                    {ses.academic_courses?.name || "Sesión general"}
                  </strong>
                  <span>
                    {ses.academic_sections?.name} · Prof.{" "}
                    {ses.teachers?.full_name || "Sin docente"}
                  </span>
                </button>
                <div className="role-item-actions">
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() =>
                      setSessionModal({
                        ...ses,
                        class_schedule_id: ses.class_schedule_id || "",
                        course_id: ses.course_id || "",
                        teacher_id: ses.teacher_id || "",
                        classroom_id: ses.classroom_id || "",
                        start_time: ses.start_time?.slice(0, 5) || "",
                        end_time: ses.end_time?.slice(0, 5) || "",
                        topic: ses.topic || "",
                        notes: ses.notes || "",
                      })
                    }
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn-danger btn-xs"
                    disabled={saving}
                    onClick={() => handleDeleteSession(ses)}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
            {sessions.length === 0 && (
              <p className="subtitle">
                Crea una sesión para tomar asistencia y registrar tardanzas.
              </p>
            )}
          </div>
        </section>

        <section className="panel">
          {activeSession ? (
            <>
              <div className="panel-header">
                <div>
                  <h3>
                    Lista de asistencia · {activeSession.academic_sections?.name}
                  </h3>
                  <p className="subtitle">
                    {activeSession.session_date}{" "}
                    {activeSession.start_time
                      ? `(${activeSession.start_time.slice(0, 5)}–${activeSession.end_time?.slice(0, 5) || ""})`
                      : ""}{" "}
                    · Docente:{" "}
                    <strong>
                      {activeSession.teachers?.full_name || "Sin asignar"}
                    </strong>{" "}
                    ({activeSession.teacher_attendance_status}
                    {activeSession.teacher_late_minutes > 0
                      ? ` · ${activeSession.teacher_late_minutes} min`
                      : ""}
                    )
                  </p>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() =>
                      setRollDraft((prev) =>
                        prev.map((row) => ({
                          ...row,
                          status: "presente",
                          late_minutes: 0,
                        }))
                      )
                    }
                  >
                    Todos Presente
                  </button>
                  <button
                    type="button"
                    className="btn-primary btn-compact"
                    disabled={saving || rollDraft.length === 0}
                    onClick={handleSaveRollCall}
                  >
                    {saving ? "Guardando..." : "Guardar asistencia"}
                  </button>
                </div>
              </div>

              {rollDraft.length === 0 ? (
                <div className="alert alert-info">
                  No hay estudiantes matriculados en la sección{" "}
                  <strong>{activeSession.academic_sections?.name}</strong>.
                  Inscribe estudiantes en el <strong>Módulo 5 · Matrículas</strong>.
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Estudiante</th>
                        <th>Estado</th>
                        <th>Hora llegada / Tardanza (min)</th>
                        <th>Observación / Motivo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rollDraft.map((row, index) => (
                        <tr key={row.student_id}>
                          <td>
                            <strong>{row.full_name}</strong>
                            <div className="cell-sub">
                              <code>{row.student_code}</code>
                            </div>
                          </td>
                          <td>
                            <select
                              className="inline-select"
                              value={row.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value;
                                setRollDraft((prev) =>
                                  prev.map((item, i) =>
                                    i === index
                                      ? {
                                          ...item,
                                          status: nextStatus,
                                          late_minutes:
                                            nextStatus === "tardanza"
                                              ? item.late_minutes || 10
                                              : 0,
                                        }
                                      : item
                                  )
                                );
                              }}
                            >
                              {ATTENDANCE_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            {row.status === "tardanza" ? (
                              <div className="inline-tardy-inputs">
                                <input
                                  type="time"
                                  value={row.arrival_time}
                                  onChange={(e) =>
                                    setRollDraft((prev) =>
                                      prev.map((item, i) =>
                                        i === index
                                          ? {
                                              ...item,
                                              arrival_time: e.target.value,
                                            }
                                          : item
                                      )
                                    )
                                  }
                                />
                                <input
                                  type="number"
                                  min={1}
                                  placeholder="min"
                                  value={row.late_minutes}
                                  onChange={(e) =>
                                    setRollDraft((prev) =>
                                      prev.map((item, i) =>
                                        i === index
                                          ? {
                                              ...item,
                                              late_minutes: e.target.value,
                                            }
                                          : item
                                      )
                                    )
                                  }
                                />
                              </div>
                            ) : (
                              <span className="muted-inline">—</span>
                            )}
                          </td>
                          <td>
                            <input
                              type="text"
                              className="inline-text"
                              placeholder="Nota o motivo"
                              value={row.notes}
                              onChange={(e) =>
                                setRollDraft((prev) =>
                                  prev.map((item, i) =>
                                    i === index
                                      ? { ...item, notes: e.target.value }
                                      : item
                                  )
                                )
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <p className="subtitle">
              Selecciona o crea una sesión para registrar la asistencia.
            </p>
          )}
        </section>
      </div>

      {sessionModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>
                {sessionModal.id
                  ? "Editar sesión de asistencia"
                  : "Nueva sesión de asistencia"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setSessionModal(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSaveSession}>
              {schedules.length > 0 && !sessionModal.id && (
                <div className="field">
                  <label>Basada en clase programada (opcional)</label>
                  <select
                    value={sessionModal.class_schedule_id}
                    onChange={(e) => {
                      const sch = schedules.find(
                        (s) => s.id === e.target.value
                      );
                      setSessionModal((p) => ({
                        ...p,
                        class_schedule_id: e.target.value,
                        section_id: sch ? sch.section_id : p.section_id,
                        course_id: sch ? sch.course_id : p.course_id,
                        teacher_id: sch ? sch.teacher_id || "" : p.teacher_id,
                        classroom_id: sch
                          ? sch.classroom_id || ""
                          : p.classroom_id,
                        start_time: sch
                          ? sch.start_time.slice(0, 5)
                          : p.start_time,
                        end_time: sch ? sch.end_time.slice(0, 5) : p.end_time,
                      }));
                    }}
                  >
                    <option value="">Sesión manual</option>
                    {schedules.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.academic_sections?.name} ·{" "}
                        {sch.academic_courses?.name} (
                        {sch.start_time.slice(0, 5)}–{sch.end_time.slice(0, 5)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field-row">
                <div className="field">
                  <label>Sección *</label>
                  <select
                    value={sessionModal.section_id}
                    onChange={(e) =>
                      setSessionModal((p) => ({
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
                    value={sessionModal.course_id}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        course_id: e.target.value,
                      }))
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
                  <label>Profesor</label>
                  <select
                    value={sessionModal.teacher_id}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        teacher_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin docente</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Aula</label>
                  <select
                    value={sessionModal.classroom_id}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        classroom_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Virtual / Sin aula</option>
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
                  <label>Fecha *</label>
                  <input
                    type="date"
                    value={sessionModal.session_date}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        session_date: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Franja horaria</label>
                  <div className="inline-tardy-inputs">
                    <input
                      type="time"
                      value={sessionModal.start_time}
                      onChange={(e) =>
                        setSessionModal((p) => ({
                          ...p,
                          start_time: e.target.value,
                        }))
                      }
                    />
                    <input
                      type="time"
                      value={sessionModal.end_time}
                      onChange={(e) =>
                        setSessionModal((p) => ({
                          ...p,
                          end_time: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Asistencia del docente</label>
                  <select
                    value={sessionModal.teacher_attendance_status}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        teacher_attendance_status: e.target.value,
                      }))
                    }
                  >
                    {TEACHER_ATTENDANCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Tardanza docente (minutos)</label>
                  <input
                    type="number"
                    min={0}
                    disabled={
                      sessionModal.teacher_attendance_status !== "tardanza"
                    }
                    value={sessionModal.teacher_late_minutes}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        teacher_late_minutes: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Tema de la clase</label>
                <input
                  type="text"
                  placeholder="Ej. Factorización y ecuaciones cuadráticas"
                  value={sessionModal.topic}
                  onChange={(e) =>
                    setSessionModal((p) => ({ ...p, topic: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSessionModal(null)}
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
    </div>
  );
}
