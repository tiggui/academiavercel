import { useState } from "react";
import {
  COURSE_STATUS_OPTIONS,
  deleteTeacherCourse,
  saveTeacherCourse,
} from "../../services/teacherManagementService";

export default function TeacherCoursesTab({
  teacher,
  courses,
  workload,
  periods,
  campuses,
  onReload,
}) {
  const [modalCourse, setModalCourse] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  function openNewModal() {
    const currentPeriod = periods.find((p) => p.is_current) || periods[0];
    setError("");
    setFeedback("");
    setModalCourse({
      id: null,
      academic_period_id: currentPeriod?.id || "",
      campus_id: teacher.campus_id || campuses[0]?.id || "",
      course_code: "",
      course_name: "",
      subject_area: teacher.subjects?.[0] || teacher.specialty || "",
      group_code: "G1",
      weekly_hours: 4,
      modality: "presencial",
      course_status: "activo",
      notes: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalCourse.course_code.trim() || !modalCourse.course_name.trim()) {
      setError("El código y el nombre del curso son obligatorios.");
      return;
    }
    if (!modalCourse.weekly_hours || Number(modalCourse.weekly_hours) <= 0) {
      setError("Las horas semanales deben ser mayores a 0.");
      return;
    }

    setSaving(true);
    try {
      await saveTeacherCourse(teacher.id, modalCourse);
      setModalCourse(null);
      await onReload();
      setFeedback("Curso asignado actualizado correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(course) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteTeacherCourse(course.id);
      await onReload();
      setFeedback(`Curso "${course.course_name}" desasignado.`);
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
            <h3>Resumen de carga horaria semanal</h3>
            <p className="subtitle">
              Comparación entre horas asignadas en cursos activos, bloques de horario y tope contractual.
            </p>
          </div>
          <span
            className={`badge ${
              workload.isOverloaded ? "badge-suspended" : "badge-active"
            }`}
          >
            {workload.isOverloaded
              ? "Sobrecarga horaria"
              : `${workload.utilizationPercent}% ocupado`}
          </span>
        </div>

        <div className="workload-meter-wrap">
          <div className="workload-bar-track">
            <div
              className={`workload-bar-fill ${
                workload.isOverloaded ? "is-over" : ""
              }`}
              style={{
                width: `${Math.min(100, workload.utilizationPercent)}%`,
              }}
            />
          </div>
          <div className="workload-stats-row">
            <span>
              <strong>{workload.assignedCourseHours} h/sem</strong> asignadas en{" "}
              {workload.activeCoursesCount} cursos activos
            </span>
            <span>
              <strong>{workload.scheduledBlockHours} h/sem</strong> programadas en horario
            </span>
            <span>
              Tope máximo: <strong>{workload.maxWeeklyHours} h/sem</strong>
            </span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Cursos asignados</h3>
            <p className="subtitle">
              Grupos, periodos, modalidad y horas semanales a cargo del profesor.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={openNewModal}
          >
            + Asignar curso
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Curso</th>
                <th>Periodo / Sede</th>
                <th>Asignatura</th>
                <th>Carga semanal</th>
                <th>Modalidad</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((course) => (
                <tr key={course.id}>
                  <td>
                    <strong>{course.course_name}</strong>
                    <div className="cell-sub">
                      <code>{course.course_code}</code> · Grupo {course.group_code}
                    </div>
                  </td>
                  <td>
                    <div>{course.academic_periods?.code || "Sin periodo"}</div>
                    <div className="cell-sub">
                      {course.campuses?.name || "Sin sede"}
                    </div>
                  </td>
                  <td>{course.subject_area || "—"}</td>
                  <td>
                    <strong>{course.weekly_hours} h</strong>
                  </td>
                  <td>{course.modality}</td>
                  <td>
                    <span
                      className={`badge ${
                        course.course_status === "activo"
                          ? "badge-active"
                          : course.course_status === "cancelado"
                          ? "badge-suspended"
                          : "badge-planned"
                      }`}
                    >
                      {COURSE_STATUS_OPTIONS.find(
                        (o) => o.value === course.course_status
                      )?.label || course.course_status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setModalCourse({
                            ...course,
                            academic_period_id: course.academic_period_id || "",
                            campus_id: course.campus_id || "",
                            subject_area: course.subject_area || "",
                            notes: course.notes || "",
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDelete(course)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {courses.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    Este profesor aún no tiene cursos asignados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalCourse && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalCourse.id ? "Editar curso asignado" : "Asignar curso"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalCourse(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Código del curso *</label>
                  <input
                    type="text"
                    placeholder="REACT-201"
                    value={modalCourse.course_code}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        course_code: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Grupo / Cohorte</label>
                  <input
                    type="text"
                    placeholder="G1"
                    value={modalCourse.group_code}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        group_code: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Nombre del curso *</label>
                <input
                  type="text"
                  placeholder="Arquitectura Frontend con React"
                  value={modalCourse.course_name}
                  onChange={(e) =>
                    setModalCourse((p) => ({
                      ...p,
                      course_name: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Asignatura / Área</label>
                  <input
                    type="text"
                    value={modalCourse.subject_area}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        subject_area: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Carga horaria semanal (h) *</label>
                  <input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={modalCourse.weekly_hours}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        weekly_hours: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Periodo académico</label>
                  <select
                    value={modalCourse.academic_period_id}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        academic_period_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin periodo</option>
                    {periods.map((period) => (
                      <option key={period.id} value={period.id}>
                        {period.code} · {period.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Sede</label>
                  <select
                    value={modalCourse.campus_id}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        campus_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin sede</option>
                    {campuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Modalidad</label>
                  <select
                    value={modalCourse.modality}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        modality: e.target.value,
                      }))
                    }
                  >
                    <option value="presencial">Presencial</option>
                    <option value="virtual">Virtual</option>
                    <option value="hibrida">Híbrida</option>
                  </select>
                </div>
                <div className="field">
                  <label>Estado</label>
                  <select
                    value={modalCourse.course_status}
                    onChange={(e) =>
                      setModalCourse((p) => ({
                        ...p,
                        course_status: e.target.value,
                      }))
                    }
                  >
                    {COURSE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Notas</label>
                <textarea
                  rows={2}
                  value={modalCourse.notes}
                  onChange={(e) =>
                    setModalCourse((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalCourse(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar curso"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
