import { useState } from "react";
import {
  DOCUMENT_TYPE_OPTIONS,
  deleteStudentGuardian,
  saveStudentGuardian,
} from "../../services/studentManagementService";

const EMPTY_GUARDIAN = {
  id: null,
  full_name: "",
  relationship: "Madre",
  document_type: "CC",
  document_id: "",
  phone: "",
  email: "",
  address: "",
  occupation: "",
  is_primary: true,
  is_financial_responsible: true,
  notes: "",
};

export default function StudentGuardiansTab({
  studentId,
  guardians,
  onReload,
}) {
  const [modalGuardian, setModalGuardian] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (
      !modalGuardian.full_name.trim() ||
      !modalGuardian.relationship.trim() ||
      !modalGuardian.phone.trim()
    ) {
      setError("Nombre, parentesco y teléfono del apoderado son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      await saveStudentGuardian(studentId, modalGuardian);
      setModalGuardian(null);
      await onReload();
      setFeedback("Datos del apoderado guardados correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(guardian) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteStudentGuardian(guardian.id);
      await onReload();
      setFeedback(`Apoderado "${guardian.full_name}" eliminado.`);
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
          <h3>Datos del apoderado / acudiente</h3>
          <p className="subtitle">
            Contactos responsables legal y financieramente del estudiante.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary btn-compact"
          onClick={() => {
            setError("");
            setFeedback("");
            setModalGuardian({
              ...EMPTY_GUARDIAN,
              is_primary: guardians.length === 0,
            });
          }}
        >
          + Agregar apoderado
        </button>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="cards-grid">
        {guardians.map((guardian) => (
          <article key={guardian.id} className="entity-card">
            <div className="entity-card-top">
              <div>
                <div className="title-with-badge">
                  <h4>{guardian.full_name}</h4>
                  {guardian.is_primary && (
                    <span className="badge badge-current">Principal</span>
                  )}
                  {guardian.is_financial_responsible && (
                    <span className="badge badge-planned">
                      Resp. financiero
                    </span>
                  )}
                </div>
                <p className="subtitle">{guardian.relationship}</p>
              </div>
            </div>

            <dl className="entity-meta">
              <div>
                <dt>Documento</dt>
                <dd>
                  {guardian.document_id
                    ? `${guardian.document_type} ${guardian.document_id}`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Teléfono</dt>
                <dd>{guardian.phone}</dd>
              </div>
              <div>
                <dt>Correo</dt>
                <dd>{guardian.email || "—"}</dd>
              </div>
            </dl>

            {(guardian.occupation || guardian.address || guardian.notes) && (
              <div className="cell-sub">
                {guardian.occupation && <div>Ocupación: {guardian.occupation}</div>}
                {guardian.address && <div>Dirección: {guardian.address}</div>}
                {guardian.notes && <div>Notas: {guardian.notes}</div>}
              </div>
            )}

            <div className="row-actions">
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() =>
                  setModalGuardian({
                    ...guardian,
                    document_id: guardian.document_id || "",
                    email: guardian.email || "",
                    address: guardian.address || "",
                    occupation: guardian.occupation || "",
                    notes: guardian.notes || "",
                  })
                }
              >
                Editar
              </button>
              <button
                type="button"
                className="btn-danger btn-xs"
                disabled={saving}
                onClick={() => handleDelete(guardian)}
              >
                Eliminar
              </button>
            </div>
          </article>
        ))}
        {guardians.length === 0 && (
          <p className="subtitle">
            Este estudiante aún no tiene apoderados registrados.
          </p>
        )}
      </div>

      {modalGuardian && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalGuardian.id ? "Editar apoderado" : "Nuevo apoderado"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalGuardian(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Nombre completo *</label>
                  <input
                    type="text"
                    value={modalGuardian.full_name}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        full_name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Parentesco *</label>
                  <input
                    type="text"
                    placeholder="Madre, Padre, Tutor..."
                    value={modalGuardian.relationship}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        relationship: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Tipo documento</label>
                  <select
                    value={modalGuardian.document_type}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        document_type: e.target.value,
                      }))
                    }
                  >
                    {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Número de documento</label>
                  <input
                    type="text"
                    value={modalGuardian.document_id}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        document_id: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Teléfono *</label>
                  <input
                    type="text"
                    value={modalGuardian.phone}
                    onChange={(e) =>
                      setModalGuardian((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Correo electrónico</label>
                  <input
                    type="email"
                    value={modalGuardian.email}
                    onChange={(e) =>
                      setModalGuardian((p) => ({ ...p, email: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Ocupación</label>
                  <input
                    type="text"
                    value={modalGuardian.occupation}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        occupation: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Dirección</label>
                  <input
                    type="text"
                    value={modalGuardian.address}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        address: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(modalGuardian.is_primary)}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        is_primary: e.target.checked,
                      }))
                    }
                  />
                  <span>Apoderado principal</span>
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(modalGuardian.is_financial_responsible)}
                    onChange={(e) =>
                      setModalGuardian((p) => ({
                        ...p,
                        is_financial_responsible: e.target.checked,
                      }))
                    }
                  />
                  <span>Responsable financiero</span>
                </label>
              </div>

              <div className="field">
                <label>Observaciones</label>
                <textarea
                  rows={2}
                  value={modalGuardian.notes}
                  onChange={(e) =>
                    setModalGuardian((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalGuardian(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar apoderado"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
