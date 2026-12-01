import { useState } from "react";
import { PROGRAM_OPTIONS } from "../../services/studentAuth";
import {
  ENROLLMENT_STATUS_OPTIONS,
  STUDENT_STATUS_OPTIONS,
  TUITION_STATUS_OPTIONS,
  deleteStudentEnrollment,
  saveStudentEnrollment,
} from "../../services/studentManagementService";

export default function StudentEnrollmentsTab({
  student,
  enrollments,
  statusHistory,
  periods,
  campuses,
  onReload,
}) {
  const [modalEnrollment, setModalEnrollment] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  function openNewModal() {
    const currentPeriod = periods.find((p) => p.is_current) || periods[0];
    setError("");
    setFeedback("");
    setModalEnrollment({
      id: null,
      academic_period_id: currentPeriod?.id || "",
      campus_id: student.campus_id || campuses[0]?.id || "",
      program: student.program || PROGRAM_OPTIONS[0],
      modality: "presencial",
      schedule_shift: "diurna",
      enrollment_date: new Date().toISOString().slice(0, 10),
      enrollment_status: "matriculado",
      tuition_status: "pendiente",
      notes: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalEnrollment.program.trim()) {
      setError("El programa de matrícula es obligatorio.");
      return;
    }

    setSaving(true);
    try {
      await saveStudentEnrollment(student.id, modalEnrollment);
      setModalEnrollment(null);
      await onReload();
      setFeedback("Matrícula guardada correctamente.");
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
      await deleteStudentEnrollment(item.id);
      await onReload();
      setFeedback("Matrícula eliminada.");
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
            <h3>Historial de matrículas</h3>
            <p className="subtitle">
              Inscripciones por periodo académico, sede, jornada y estado financiero.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={openNewModal}
          >
            + Nueva matrícula
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Periodo</th>
                <th>Programa / Sede</th>
                <th>Modalidad / Jornada</th>
                <th>Fecha</th>
                <th>Matrícula</th>
                <th>Pago</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((enr) => (
                <tr key={enr.id}>
                  <td>
                    <code>{enr.academic_periods?.code || "Sin periodo"}</code>
                  </td>
                  <td>
                    <strong>{enr.program}</strong>
                    <div className="cell-sub">
                      {enr.campuses?.name || "Sin sede"}
                      {enr.notes ? ` · ${enr.notes}` : ""}
                    </div>
                  </td>
                  <td>
                    {enr.modality} · {enr.schedule_shift}
                  </td>
                  <td>{enr.enrollment_date}</td>
                  <td>
                    <span className="pill">
                      {ENROLLMENT_STATUS_OPTIONS.find(
                        (o) => o.value === enr.enrollment_status
                      )?.label || enr.enrollment_status}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        enr.tuition_status === "pagado" ||
                        enr.tuition_status === "becado"
                          ? "badge-active"
                          : enr.tuition_status === "en_mora"
                          ? "badge-suspended"
                          : "badge-current"
                      }`}
                    >
                      {TUITION_STATUS_OPTIONS.find(
                        (o) => o.value === enr.tuition_status
                      )?.label || enr.tuition_status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setModalEnrollment({
                            ...enr,
                            academic_period_id: enr.academic_period_id || "",
                            campus_id: enr.campus_id || "",
                            notes: enr.notes || "",
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDelete(enr)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {enrollments.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    No hay matrículas registradas para este estudiante.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Historial de estado del estudiante</h3>
            <p className="subtitle">
              Trazabilidad de cambios entre activo, retirado y egresado.
            </p>
          </div>
        </div>

        <div className="breakdown-list">
          {statusHistory.map((item) => (
            <div key={item.id} className="breakdown-row">
              <div>
                <strong>
                  {item.previous_status
                    ? `${
                        STUDENT_STATUS_OPTIONS.find(
                          (s) => s.value === item.previous_status
                        )?.label || item.previous_status
                      } → `
                    : "Inicio → "}
                  {STUDENT_STATUS_OPTIONS.find(
                    (s) => s.value === item.new_status
                  )?.label || item.new_status}
                </strong>
                <div className="cell-sub">
                  {item.reason || "Sin motivo especificado"}
                </div>
              </div>
              <span className="muted-inline">
                {new Date(item.changed_at).toLocaleString("es-CO")}
              </span>
            </div>
          ))}
          {statusHistory.length === 0 && (
            <p className="subtitle">
              Sin cambios de estado registrados todavía.
            </p>
          )}
        </div>
      </section>

      {modalEnrollment && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalEnrollment.id ? "Editar matrícula" : "Nueva matrícula"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalEnrollment(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Periodo académico</label>
                  <select
                    value={modalEnrollment.academic_period_id}
                    onChange={(e) =>
                      setModalEnrollment((p) => ({
                        ...p,
                        academic_period_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin periodo asignado</option>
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
                    value={modalEnrollment.campus_id}
                    onChange={(e) =>
                      setModalEnrollment((p) => ({
                        ...p,
                        campus_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Sin sede asignada</option>
                    {campuses.map((campus) => (
                      <option key={campus.id} value={campus.id}>
                        {campus.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Programa *</label>
                <select
                  value={modalEnrollment.program}
                  onChange={(e) =>
                    setModalEnrollment((p) => ({
                      ...p,
                      program: e.target.value,
                    }))
                  }
                >
                  {PROGRAM_OPTIONS.map((prog) => (
                    <option key={prog} value={prog}>
                      {prog}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Modalidad</label>
                  <select
                    value={modalEnrollment.modality}
                    onChange={(e) =>
                      setModalEnrollment((p) => ({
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
                  <label>Jornada</label>
                  <select
                    value={modalEnrollment.schedule_shift}
                    onChange={(e) =>
                      setModalEnrollment((p) => ({
                        ...p,
                        schedule_shift: e.target.value,
                      }))
                    }
                  >
                    <option value="diurna">Diurna</option>
                    <option value="nocturna">Nocturna</option>
                    <option value="fin_de_semana">Fin de semana</option>
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Estado de matrícula</label>
                  <select
                    value={modalEnrollment.enrollment_status}
                    onChange={(e) =>
                      setModalEnrollment((p) => ({
                        ...p,
                        enrollment_status: e.target.value,
                      }))
                    }
                  >
                    {ENROLLMENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Estado financiero</label>
                  <select
                    value={modalEnrollment.tuition_status}
                    onChange={(e) =>
                      setModalEnrollment((p) => ({
                        ...p,
                        tuition_status: e.target.value,
                      }))
                    }
                  >
                    {TUITION_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Fecha de matrícula</label>
                <input
                  type="date"
                  value={modalEnrollment.enrollment_date}
                  onChange={(e) =>
                    setModalEnrollment((p) => ({
                      ...p,
                      enrollment_date: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="field">
                <label>Observaciones</label>
                <textarea
                  rows={2}
                  value={modalEnrollment.notes}
                  onChange={(e) =>
                    setModalEnrollment((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalEnrollment(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar matrícula"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
