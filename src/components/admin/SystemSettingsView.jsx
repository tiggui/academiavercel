import { useEffect, useMemo, useState } from "react";
import {
  createSystemSetting,
  fetchSystemSettings,
  saveSystemSettingsBatch,
} from "../../services/adminService";

const CATEGORY_LABELS = {
  general: "Configuración general",
  academico: "Reglas académicas",
  admisiones: "Admisiones y registro",
  notificaciones: "Notificaciones",
};

const EMPTY_SETTING = {
  key: "",
  category: "general",
  label: "",
  value: "",
  value_type: "text",
  description: "",
};

export default function SystemSettingsView({ currentUserId }) {
  const [settings, setSettings] = useState([]);
  const [draftValues, setDraftValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [newSettingModal, setNewSettingModal] = useState(null);

  async function loadSettings() {
    setLoading(true);
    setError("");
    try {
      const data = await fetchSystemSettings();
      setSettings(data);
      const initial = {};
      for (const item of data) {
        initial[item.key] = item.value;
      }
      setDraftValues(initial);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  const changedEntries = useMemo(() => {
    return settings
      .filter((s) => draftValues[s.key] !== s.value)
      .map((s) => ({ key: s.key, value: draftValues[s.key] }));
  }, [settings, draftValues]);

  const groupedSettings = useMemo(() => {
    const groups = new Map();
    for (const item of settings) {
      if (!groups.has(item.category)) {
        groups.set(item.category, []);
      }
      groups.get(item.category).push(item);
    }
    return Array.from(groups.entries());
  }, [settings]);

  async function handleSaveAll() {
    if (changedEntries.length === 0) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await saveSystemSettingsBatch(changedEntries, currentUserId);
      await loadSettings();
      setFeedback("Parámetros del sistema guardados correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateSetting(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!newSettingModal.key.trim() || !newSettingModal.label.trim()) {
      setError("La clave y el nombre del parámetro son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      await createSystemSetting(newSettingModal, currentUserId);
      setNewSettingModal(null);
      await loadSettings();
      setFeedback("Nuevo parámetro registrado.");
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
            <h3>Parámetros institucionales</h3>
            <p className="subtitle">
              Ajusta reglas globales de operación, admisiones y evaluación.
            </p>
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={() => {
                setError("");
                setFeedback("");
                setNewSettingModal(EMPTY_SETTING);
              }}
            >
              + Nuevo parámetro
            </button>
            <button
              type="button"
              className="btn-primary btn-compact"
              disabled={saving || changedEntries.length === 0}
              onClick={handleSaveAll}
            >
              {saving
                ? "Guardando..."
                : changedEntries.length > 0
                ? `Guardar cambios (${changedEntries.length})`
                : "Sin cambios"}
            </button>
          </div>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="panel-state">Cargando parámetros...</div>
        ) : (
          <div className="settings-groups">
            {groupedSettings.map(([category, items]) => (
              <div key={category} className="settings-group">
                <h4>{CATEGORY_LABELS[category] || category}</h4>
                <div className="settings-list">
                  {items.map((item) => (
                    <div key={item.key} className="setting-row">
                      <div className="setting-info">
                        <label htmlFor={`setting-${item.key}`}>
                          {item.label}
                        </label>
                        {item.description && (
                          <p className="subtitle">{item.description}</p>
                        )}
                        <code>{item.key}</code>
                      </div>

                      <div className="setting-control">
                        {item.value_type === "boolean" ? (
                          <label className="switch-label">
                            <input
                              id={`setting-${item.key}`}
                              type="checkbox"
                              checked={draftValues[item.key] === "true"}
                              onChange={(e) =>
                                setDraftValues((prev) => ({
                                  ...prev,
                                  [item.key]: e.target.checked
                                    ? "true"
                                    : "false",
                                }))
                              }
                            />
                            <span>
                              {draftValues[item.key] === "true"
                                ? "Habilitado"
                                : "Deshabilitado"}
                            </span>
                          </label>
                        ) : (
                          <input
                            id={`setting-${item.key}`}
                            type={item.value_type === "number" ? "number" : item.value_type === "email" ? "email" : "text"}
                            step={item.value_type === "number" ? "any" : undefined}
                            value={draftValues[item.key] ?? ""}
                            onChange={(e) =>
                              setDraftValues((prev) => ({
                                ...prev,
                                [item.key]: e.target.value,
                              }))
                            }
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {newSettingModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>Nuevo parámetro del sistema</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setNewSettingModal(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleCreateSetting}>
              <div className="field-row">
                <div className="field">
                  <label>Clave *</label>
                  <input
                    type="text"
                    placeholder="max_courses_per_student"
                    value={newSettingModal.key}
                    onChange={(e) =>
                      setNewSettingModal((p) => ({ ...p, key: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Categoría</label>
                  <select
                    value={newSettingModal.category}
                    onChange={(e) =>
                      setNewSettingModal((p) => ({
                        ...p,
                        category: e.target.value,
                      }))
                    }
                  >
                    {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Etiqueta *</label>
                  <input
                    type="text"
                    placeholder="Máximo de cursos por estudiante"
                    value={newSettingModal.label}
                    onChange={(e) =>
                      setNewSettingModal((p) => ({
                        ...p,
                        label: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Tipo de valor</label>
                  <select
                    value={newSettingModal.value_type}
                    onChange={(e) =>
                      setNewSettingModal((p) => ({
                        ...p,
                        value_type: e.target.value,
                      }))
                    }
                  >
                    <option value="text">Texto</option>
                    <option value="number">Número</option>
                    <option value="boolean">Booleano (Sí/No)</option>
                    <option value="email">Correo</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Valor inicial</label>
                <input
                  type="text"
                  value={newSettingModal.value}
                  onChange={(e) =>
                    setNewSettingModal((p) => ({ ...p, value: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={2}
                  value={newSettingModal.description}
                  onChange={(e) =>
                    setNewSettingModal((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setNewSettingModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Creando..." : "Crear parámetro"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
