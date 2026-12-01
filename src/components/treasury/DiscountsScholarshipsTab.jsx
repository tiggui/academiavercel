import { useState } from "react";
import {
  deleteDiscountScholarship,
  formatMoney,
  saveDiscountScholarship,
} from "../../services/treasuryService";

const EMPTY_DISCOUNT = {
  id: null,
  code: "",
  name: "",
  benefit_type: "descuento",
  discount_mode: "porcentaje",
  discount_value: 15,
  applies_to: "ambos",
  description: "",
  is_active: true,
};

export default function DiscountsScholarshipsTab({ discounts, onReload }) {
  const [modalItem, setModalItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (
      !modalItem.code.trim() ||
      !modalItem.name.trim() ||
      Number(modalItem.discount_value) <= 0
    ) {
      setError("Código, nombre y valor del beneficio son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveDiscountScholarship(modalItem);
      setModalItem(null);
      await onReload();
      setFeedback(`Beneficio "${saved.name}" guardado.`);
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
      await deleteDiscountScholarship(item.id);
      await onReload();
      setFeedback(`Beneficio "${item.name}" eliminado.`);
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
          <h3>Catálogo de descuentos y becas</h3>
          <p className="subtitle">
            Porcentajes o montos fijos aplicables a matrículas y pensiones.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary btn-compact"
          onClick={() => {
            setError("");
            setFeedback("");
            setModalItem(EMPTY_DISCOUNT);
          }}
        >
          + Nuevo descuento / beca
        </button>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="cards-grid">
        {discounts.map((d) => (
          <article key={d.id} className="entity-card">
            <div className="entity-card-top">
              <div>
                <div className="title-with-badge">
                  <code>{d.code}</code>
                  <span
                    className={`badge ${
                      d.benefit_type === "beca"
                        ? "badge-current"
                        : "badge-planned"
                    }`}
                  >
                    {d.benefit_type}
                  </span>
                  <span
                    className={`badge ${
                      d.is_active ? "badge-active" : "badge-inactive"
                    }`}
                  >
                    {d.is_active ? "Vigente" : "Inactivo"}
                  </span>
                </div>
                <h4>{d.name}</h4>
                <p className="subtitle">
                  {d.discount_mode === "porcentaje"
                    ? `${d.discount_value}% de descuento`
                    : `${formatMoney(d.discount_value)} de descuento`}{" "}
                  · Aplica a: <strong>{d.applies_to}</strong>
                </p>
              </div>
            </div>

            {d.description && <p className="subtitle">{d.description}</p>}

            <div className="row-actions">
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() =>
                  setModalItem({
                    ...d,
                    description: d.description || "",
                  })
                }
              >
                Editar
              </button>
              <button
                type="button"
                className="btn-danger btn-xs"
                disabled={saving}
                onClick={() => handleDelete(d)}
              >
                Eliminar
              </button>
            </div>
          </article>
        ))}
      </div>

      {modalItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>
                {modalItem.id
                  ? "Editar descuento o beca"
                  : "Nuevo descuento o beca"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalItem(null)}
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
                    placeholder="BECA-50"
                    value={modalItem.code}
                    onChange={(e) =>
                      setModalItem((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Tipo de beneficio</label>
                  <select
                    value={modalItem.benefit_type}
                    onChange={(e) =>
                      setModalItem((p) => ({
                        ...p,
                        benefit_type: e.target.value,
                      }))
                    }
                  >
                    <option value="descuento">Descuento</option>
                    <option value="beca">Beca</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Nombre *</label>
                <input
                  type="text"
                  value={modalItem.name}
                  onChange={(e) =>
                    setModalItem((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Modalidad</label>
                  <select
                    value={modalItem.discount_mode}
                    onChange={(e) =>
                      setModalItem((p) => ({
                        ...p,
                        discount_mode: e.target.value,
                      }))
                    }
                  >
                    <option value="porcentaje">Porcentaje (%)</option>
                    <option value="monto_fijo">Monto fijo (S/)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Valor *</label>
                  <input
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={modalItem.discount_value}
                    onChange={(e) =>
                      setModalItem((p) => ({
                        ...p,
                        discount_value: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Aplica a</label>
                <select
                  value={modalItem.applies_to}
                  onChange={(e) =>
                    setModalItem((p) => ({ ...p, applies_to: e.target.value }))
                  }
                >
                  <option value="ambos">Matrícula y pensión</option>
                  <option value="matricula">Solo matrícula</option>
                  <option value="pension">Solo pensión</option>
                </select>
              </div>

              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={2}
                  value={modalItem.description}
                  onChange={(e) =>
                    setModalItem((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </div>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(modalItem.is_active)}
                  onChange={(e) =>
                    setModalItem((p) => ({ ...p, is_active: e.target.checked }))
                  }
                />
                <span>Beneficio activo</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalItem(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
