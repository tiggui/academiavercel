import { useMemo, useState } from "react";
import {
  JUSTIFICATION_STATUS_OPTIONS,
  saveJustificationDecision,
} from "../../services/attendanceService";

export default function JustificationsTab({
  records,
  currentUserId,
  onReload,
}) {
  const [filterStatus, setFilterStatus] = useState("all");
  const [modalItem, setModalItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const relevantRecords = useMemo(() => {
    return records.filter((r) => {
      const isAbsenceOrLate = [
        "falta",
        "tardanza",
        "justificada",
      ].includes(r.status);
      if (!isAbsenceOrLate) return false;
      if (filterStatus === "all") return true;
      return r.justification_status === filterStatus;
    });
  }, [records, filterStatus]);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalItem.justification_reason.trim()) {
      setError("Ingresa el motivo de la justificación.");
      return;
    }

    setSaving(true);
    try {
      await saveJustificationDecision(modalItem.id, {
        justification_status: modalItem.justification_status,
        justification_reason: modalItem.justification_reason,
        justification_document_ref: modalItem.justification_document_ref,
        justifiedBy: currentUserId,
      });
      setModalItem(null);
      await onReload();
      setFeedback("Justificación actualizada correctamente.");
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
          <h3>Justificación de inasistencias y tardanzas</h3>
          <p className="subtitle">
            Revisa faltas o tardanzas registradas y aprueba o rechaza su justificación con soporte.
          </p>
        </div>
        <select
          className="inline-select"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="all">Todas las incidencias</option>
          {JUSTIFICATION_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Fecha / Curso</th>
              <th>Estudiante</th>
              <th>Incidencia</th>
              <th>Motivo / Soporte</th>
              <th>Estado justificación</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {relevantRecords.map((rec) => (
              <tr key={rec.id}>
                <td>
                  <strong>
                    {rec.attendance_sessions?.session_date || "—"}
                  </strong>
                  <div className="cell-sub">
                    {rec.attendance_sessions?.academic_courses?.name ||
                      "Curso"}{" "}
                    · {rec.attendance_sessions?.academic_sections?.name || ""}
                  </div>
                </td>
                <td>
                  <strong>{rec.students?.full_name}</strong>
                  <div className="cell-sub">
                    <code>{rec.students?.student_code}</code>
                  </div>
                </td>
                <td>
                  <span
                    className={`badge ${
                      rec.status === "falta"
                        ? "badge-suspended"
                        : rec.status === "justificada"
                        ? "badge-active"
                        : "badge-current"
                    }`}
                  >
                    {rec.status}
                    {rec.status === "tardanza" && rec.late_minutes > 0
                      ? ` (${rec.late_minutes}m)`
                      : ""}
                  </span>
                </td>
                <td>
                  <div>{rec.justification_reason || "Sin justificación"}</div>
                  {rec.justification_document_ref && (
                    <div className="cell-sub">
                      Soporte: <code>{rec.justification_document_ref}</code>
                    </div>
                  )}
                </td>
                <td>
                  <span className="pill">
                    {JUSTIFICATION_STATUS_OPTIONS.find(
                      (o) => o.value === rec.justification_status
                    )?.label || rec.justification_status}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() =>
                      setModalItem({
                        id: rec.id,
                        studentName: rec.students?.full_name,
                        date: rec.attendance_sessions?.session_date,
                        justification_status:
                          rec.justification_status === "no_aplica"
                            ? "aprobada"
                            : rec.justification_status,
                        justification_reason: rec.justification_reason || "",
                        justification_document_ref:
                          rec.justification_document_ref || "",
                      })
                    }
                  >
                    Justificar
                  </button>
                </td>
              </tr>
            ))}
            {relevantRecords.length === 0 && (
              <tr>
                <td colSpan={6} className="empty-cell">
                  No hay inasistencias ni tardanzas para el filtro seleccionado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <div>
                <h3>Resolver justificación</h3>
                <p className="subtitle">
                  {modalItem.studentName} · {modalItem.date}
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalItem(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field">
                <label>Resolución *</label>
                <select
                  value={modalItem.justification_status}
                  onChange={(e) =>
                    setModalItem((p) => ({
                      ...p,
                      justification_status: e.target.value,
                    }))
                  }
                >
                  <option value="aprobada">
                    Aprobada (cambia estado a Justificada)
                  </option>
                  <option value="pendiente">Pendiente de soporte</option>
                  <option value="rechazada">Rechazada</option>
                </select>
              </div>

              <div className="field">
                <label>Motivo / Detalle *</label>
                <textarea
                  rows={3}
                  placeholder="Ej. Incapacidad médica presentada por el apoderado."
                  value={modalItem.justification_reason}
                  onChange={(e) =>
                    setModalItem((p) => ({
                      ...p,
                      justification_reason: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="field">
                <label>Referencia de documento / certificado</label>
                <input
                  type="text"
                  placeholder="Ej. CERT-MED-2026-045"
                  value={modalItem.justification_document_ref}
                  onChange={(e) =>
                    setModalItem((p) => ({
                      ...p,
                      justification_document_ref: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalItem(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar justificación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
