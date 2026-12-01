import { useEffect, useState } from "react";
import {
  deleteAcademicPeriod,
  fetchAcademicPeriods,
  saveAcademicPeriod,
  setCurrentAcademicPeriod,
} from "../../services/adminService";

const STATUS_LABELS = {
  planned: "Planeado",
  active: "Activo",
  closed: "Cerrado",
};

const EMPTY_PERIOD = {
  id: null,
  code: "",
  name: "",
  start_date: "",
  end_date: "",
  enrollment_start: "",
  enrollment_end: "",
  status: "planned",
  is_current: false,
  notes: "",
};

export default function AcademicPeriodsView() {
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [modalPeriod, setModalPeriod] = useState(null);

  async function loadPeriods() {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAcademicPeriods();
      setPeriods(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPeriods();
  }, []);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalPeriod.code.trim() || !modalPeriod.name.trim()) {
      setError("El código y el nombre del periodo son obligatorios.");
      return;
    }
    if (!modalPeriod.start_date || !modalPeriod.end_date) {
      setError("Las fechas de inicio y fin del periodo son obligatorias.");
      return;
    }
    if (modalPeriod.end_date < modalPeriod.start_date) {
      setError("La fecha de fin no puede ser anterior a la fecha de inicio.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAcademicPeriod(modalPeriod);
      setModalPeriod(null);
      await loadPeriods();
      setFeedback(`Periodo académico ${saved.code} guardado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSetCurrent(period) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await setCurrentAcademicPeriod(period.id);
      await loadPeriods();
      setFeedback(`${period.name} ahora es el periodo académico actual.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(period) {
    if (period.is_current) {
      setError("No puedes eliminar el periodo académico actual.");
      return;
    }
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteAcademicPeriod(period.id);
      setPeriods((prev) => prev.filter((p) => p.id !== period.id));
      setFeedback(`Periodo ${period.code} eliminado.`);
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
            <h3>Calendario de periodos académicos</h3>
            <p className="subtitle">
              Solo un periodo puede estar marcado como vigente a la vez.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setModalPeriod(EMPTY_PERIOD);
            }}
          >
            + Nuevo periodo
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="panel-state">Cargando periodos académicos...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Periodo</th>
                  <th>Vigencia lectiva</th>
                  <th>Inscripciones</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((period) => (
                  <tr key={period.id}>
                    <td>
                      <div className="title-with-badge">
                        <strong>{period.name}</strong>
                        {period.is_current && (
                          <span className="badge badge-current">Actual</span>
                        )}
                      </div>
                      <div className="cell-sub">
                        <code>{period.code}</code>
                        {period.notes ? ` · ${period.notes}` : ""}
                      </div>
                    </td>
                    <td>
                      {period.start_date} → {period.end_date}
                    </td>
                    <td>
                      {period.enrollment_start && period.enrollment_end
                        ? `${period.enrollment_start} → ${period.enrollment_end}`
                        : "Sin definir"}
                    </td>
                    <td>
                      <span className={`badge badge-${period.status}`}>
                        {STATUS_LABELS[period.status] || period.status}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {!period.is_current && (
                          <button
                            type="button"
                            className="btn-secondary btn-xs"
                            disabled={saving}
                            onClick={() => handleSetCurrent(period)}
                          >
                            Marcar actual
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-secondary btn-xs"
                          onClick={() =>
                            setModalPeriod({
                              ...period,
                              enrollment_start: period.enrollment_start || "",
                              enrollment_end: period.enrollment_end || "",
                              notes: period.notes || "",
                            })
                          }
                        >
                          Editar
                        </button>
                        {!period.is_current && (
                          <button
                            type="button"
                            className="btn-danger btn-xs"
                            disabled={saving}
                            onClick={() => handleDelete(period)}
                          >
                            Eliminar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {periods.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty-cell">
                      No hay periodos académicos configurados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalPeriod && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalPeriod.id
                  ? "Editar periodo académico"
                  : "Nuevo periodo académico"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalPeriod(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Código *</label>
                  <input
                    type="text"
                    placeholder="2027-I"
                    value={modalPeriod.code}
                    onChange={(e) =>
                      setModalPeriod((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Estado</label>
                  <select
                    value={modalPeriod.status}
                    onChange={(e) =>
                      setModalPeriod((p) => ({ ...p, status: e.target.value }))
                    }
                  >
                    <option value="planned">Planeado</option>
                    <option value="active">Activo</option>
                    <option value="closed">Cerrado</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Nombre del periodo *</label>
                <input
                  type="text"
                  placeholder="Periodo Académico 2027-I"
                  value={modalPeriod.name}
                  onChange={(e) =>
                    setModalPeriod((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Inicio de clases *</label>
                  <input
                    type="date"
                    value={modalPeriod.start_date}
                    onChange={(e) =>
                      setModalPeriod((p) => ({
                        ...p,
                        start_date: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Fin de clases *</label>
                  <input
                    type="date"
                    value={modalPeriod.end_date}
                    onChange={(e) =>
                      setModalPeriod((p) => ({ ...p, end_date: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Inicio de inscripciones</label>
                  <input
                    type="date"
                    value={modalPeriod.enrollment_start}
                    onChange={(e) =>
                      setModalPeriod((p) => ({
                        ...p,
                        enrollment_start: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Cierre de inscripciones</label>
                  <input
                    type="date"
                    value={modalPeriod.enrollment_end}
                    onChange={(e) =>
                      setModalPeriod((p) => ({
                        ...p,
                        enrollment_end: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Notas / Observaciones</label>
                <textarea
                  rows={2}
                  value={modalPeriod.notes}
                  onChange={(e) =>
                    setModalPeriod((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              {!modalPeriod.is_current && (
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(modalPeriod.is_current)}
                    onChange={(e) =>
                      setModalPeriod((p) => ({
                        ...p,
                        is_current: e.target.checked,
                      }))
                    }
                  />
                  <span>Establecer como periodo académico actual</span>
                </label>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalPeriod(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar periodo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
