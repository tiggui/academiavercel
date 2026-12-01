import { useMemo, useState } from "react";
import {
  ACADEMIC_RESULT_OPTIONS,
  deleteStudentAcademicRecord,
  saveStudentAcademicRecord,
} from "../../services/studentManagementService";

const RESULT_BADGE_CLASS = {
  en_curso: "badge-planned",
  aprobado: "badge-active",
  homologado: "badge-current",
  reprobado: "badge-suspended",
  retirado: "badge-inactive",
};

export default function StudentAcademicHistoryTab({
  studentId,
  records,
  periods,
  onReload,
}) {
  const [modalRecord, setModalRecord] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const stats = useMemo(() => {
    const graded = records.filter(
      (r) => r.final_grade !== null && r.final_grade !== undefined
    );
    const avg =
      graded.length > 0
        ? (
            graded.reduce((sum, r) => sum + Number(r.final_grade), 0) /
            graded.length
          ).toFixed(2)
        : "—";
    const approvedCredits = records
      .filter((r) => ["aprobado", "homologado"].includes(r.result_status))
      .reduce((sum, r) => sum + (Number(r.credits) || 0), 0);
    return {
      total: records.length,
      approved: records.filter((r) =>
        ["aprobado", "homologado"].includes(r.result_status)
      ).length,
      avg,
      approvedCredits,
    };
  }, [records]);

  function openNewModal() {
    const currentPeriod = periods.find((p) => p.is_current) || periods[0];
    setError("");
    setFeedback("");
    setModalRecord({
      id: null,
      academic_period_id: currentPeriod?.id || "",
      period_label: currentPeriod?.code || "2026-II",
      subject_code: "",
      subject_name: "",
      credits: 3,
      final_grade: "",
      attendance_percent: "",
      result_status: "en_curso",
      observations: "",
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalRecord.subject_name.trim() || !modalRecord.period_label.trim()) {
      setError("La asignatura y el periodo son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      await saveStudentAcademicRecord(studentId, modalRecord);
      setModalRecord(null);
      await onReload();
      setFeedback("Registro académico guardado.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(record) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteStudentAcademicRecord(record.id);
      await onReload();
      setFeedback(`Registro "${record.subject_name}" eliminado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Asignaturas cursadas</span>
          <strong className="kpi-value">{stats.total}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Asignaturas aprobadas</span>
          <strong className="kpi-value">{stats.approved}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Créditos aprobados</span>
          <strong className="kpi-value">{stats.approvedCredits}</strong>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Promedio general</span>
          <strong className="kpi-value">{stats.avg}</strong>
        </article>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Historial académico</h3>
            <p className="subtitle">
              Calificaciones, asistencia y resultado por asignatura y periodo.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={openNewModal}
          >
            + Registrar asignatura
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Periodo</th>
                <th>Asignatura</th>
                <th>Créditos</th>
                <th>Nota</th>
                <th>Asistencia</th>
                <th>Resultado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => (
                <tr key={rec.id}>
                  <td>
                    <code>{rec.academic_periods?.code || rec.period_label}</code>
                  </td>
                  <td>
                    <strong>{rec.subject_name}</strong>
                    <div className="cell-sub">
                      {rec.subject_code ? `${rec.subject_code} · ` : ""}
                      {rec.observations || "Sin observaciones"}
                    </div>
                  </td>
                  <td>{rec.credits}</td>
                  <td>
                    {rec.final_grade !== null && rec.final_grade !== undefined
                      ? rec.final_grade
                      : "—"}
                  </td>
                  <td>
                    {rec.attendance_percent !== null &&
                    rec.attendance_percent !== undefined
                      ? `${rec.attendance_percent}%`
                      : "—"}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        RESULT_BADGE_CLASS[rec.result_status] || "badge-planned"
                      }`}
                    >
                      {ACADEMIC_RESULT_OPTIONS.find(
                        (o) => o.value === rec.result_status
                      )?.label || rec.result_status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setModalRecord({
                            ...rec,
                            academic_period_id: rec.academic_period_id || "",
                            subject_code: rec.subject_code || "",
                            final_grade: rec.final_grade ?? "",
                            attendance_percent: rec.attendance_percent ?? "",
                            observations: rec.observations || "",
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        disabled={saving}
                        onClick={() => handleDelete(rec)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    No hay registros académicos cargados para este estudiante.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalRecord && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalRecord.id
                  ? "Editar registro académico"
                  : "Nuevo registro académico"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalRecord(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Periodo académico</label>
                  <select
                    value={modalRecord.academic_period_id}
                    onChange={(e) => {
                      const period = periods.find(
                        (p) => p.id === e.target.value
                      );
                      setModalRecord((p) => ({
                        ...p,
                        academic_period_id: e.target.value,
                        period_label: period ? period.code : p.period_label,
                      }));
                    }}
                  >
                    <option value="">Personalizado / Histórico</option>
                    {periods.map((period) => (
                      <option key={period.id} value={period.id}>
                        {period.code} · {period.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Etiqueta de periodo *</label>
                  <input
                    type="text"
                    placeholder="2026-II"
                    value={modalRecord.period_label}
                    onChange={(e) =>
                      setModalRecord((p) => ({
                        ...p,
                        period_label: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Código asignatura</label>
                  <input
                    type="text"
                    placeholder="WEB-101"
                    value={modalRecord.subject_code}
                    onChange={(e) =>
                      setModalRecord((p) => ({
                        ...p,
                        subject_code: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Créditos</label>
                  <input
                    type="number"
                    min={0}
                    value={modalRecord.credits}
                    onChange={(e) =>
                      setModalRecord((p) => ({ ...p, credits: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Nombre de la asignatura *</label>
                <input
                  type="text"
                  placeholder="Fundamentos de React y TypeScript"
                  value={modalRecord.subject_name}
                  onChange={(e) =>
                    setModalRecord((p) => ({
                      ...p,
                      subject_name: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Nota final</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    placeholder="4.5"
                    value={modalRecord.final_grade}
                    onChange={(e) =>
                      setModalRecord((p) => ({
                        ...p,
                        final_grade: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Asistencia (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    placeholder="95"
                    value={modalRecord.attendance_percent}
                    onChange={(e) =>
                      setModalRecord((p) => ({
                        ...p,
                        attendance_percent: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Resultado</label>
                <select
                  value={modalRecord.result_status}
                  onChange={(e) =>
                    setModalRecord((p) => ({
                      ...p,
                      result_status: e.target.value,
                    }))
                  }
                >
                  {ACADEMIC_RESULT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Observaciones</label>
                <textarea
                  rows={2}
                  value={modalRecord.observations}
                  onChange={(e) =>
                    setModalRecord((p) => ({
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
                  onClick={() => setModalRecord(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar registro"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
