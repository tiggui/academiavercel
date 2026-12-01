import { useEffect, useState } from "react";
import {
  deleteCampus,
  fetchCampuses,
  saveCampus,
} from "../../services/adminService";

const EMPTY_CAMPUS = {
  id: null,
  code: "",
  name: "",
  city: "",
  address: "",
  phone: "",
  email: "",
  manager_name: "",
  is_active: true,
};

export default function CampusesView() {
  const [campuses, setCampuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [modalCampus, setModalCampus] = useState(null);

  async function loadCampuses() {
    setLoading(true);
    setError("");
    try {
      const data = await fetchCampuses();
      setCampuses(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCampuses();
  }, []);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (
      !modalCampus.code.trim() ||
      !modalCampus.name.trim() ||
      !modalCampus.city.trim() ||
      !modalCampus.address.trim()
    ) {
      setError("Código, nombre, ciudad y dirección son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveCampus(modalCampus);
      setModalCampus(null);
      await loadCampuses();
      setFeedback(`Sede "${saved.name}" guardada correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(campus) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await saveCampus({ ...campus, is_active: !campus.is_active });
      await loadCampuses();
      setFeedback(
        `Sede "${campus.name}" ${!campus.is_active ? "activada" : "desactivada"}.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(campus) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteCampus(campus.id);
      setCampuses((prev) => prev.filter((c) => c.id !== campus.id));
      setFeedback(`Sede "${campus.name}" eliminada.`);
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
            <h3>Directorio de sedes</h3>
            <p className="subtitle">
              Administra ubicaciones, responsables y capacidad instalada.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setModalCampus(EMPTY_CAMPUS);
            }}
          >
            + Nueva sede
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="panel-state">Cargando sedes...</div>
        ) : (
          <div className="cards-grid">
            {campuses.map((campus) => {
              const rooms = campus.classrooms || [];
              const totalCapacity = rooms.reduce(
                (sum, r) => sum + (Number(r.capacity) || 0),
                0
              );

              return (
                <article key={campus.id} className="entity-card">
                  <div className="entity-card-top">
                    <div>
                      <code>{campus.code}</code>
                      <h4>{campus.name}</h4>
                      <p className="subtitle">
                        {campus.city} · {campus.address}
                      </p>
                    </div>
                    <span
                      className={`badge ${
                        campus.is_active ? "badge-active" : "badge-inactive"
                      }`}
                    >
                      {campus.is_active ? "Activa" : "Inactiva"}
                    </span>
                  </div>

                  <dl className="entity-meta">
                    <div>
                      <dt>Responsable</dt>
                      <dd>{campus.manager_name || "Sin asignar"}</dd>
                    </div>
                    <div>
                      <dt>Contacto</dt>
                      <dd>{campus.phone || campus.email || "—"}</dd>
                    </div>
                    <div>
                      <dt>Infraestructura</dt>
                      <dd>
                        {rooms.length} aulas · {totalCapacity} cupos
                      </dd>
                    </div>
                  </dl>

                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() =>
                        setModalCampus({
                          ...campus,
                          phone: campus.phone || "",
                          email: campus.email || "",
                          manager_name: campus.manager_name || "",
                        })
                      }
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      disabled={saving}
                      onClick={() => handleToggleActive(campus)}
                    >
                      {campus.is_active ? "Desactivar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      className="btn-danger btn-xs"
                      disabled={saving}
                      onClick={() => handleDelete(campus)}
                    >
                      Eliminar
                    </button>
                  </div>
                </article>
              );
            })}
            {campuses.length === 0 && (
              <p className="subtitle">No hay sedes registradas.</p>
            )}
          </div>
        )}
      </section>

      {modalCampus && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>{modalCampus.id ? "Editar sede" : "Nueva sede"}</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalCampus(null)}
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
                    placeholder="SEDE-SUR"
                    value={modalCampus.code}
                    onChange={(e) =>
                      setModalCampus((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Ciudad *</label>
                  <input
                    type="text"
                    placeholder="Cali"
                    value={modalCampus.city}
                    onChange={(e) =>
                      setModalCampus((p) => ({ ...p, city: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Nombre de la sede *</label>
                <input
                  type="text"
                  placeholder="Sede Sur"
                  value={modalCampus.name}
                  onChange={(e) =>
                    setModalCampus((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label>Dirección *</label>
                <input
                  type="text"
                  placeholder="Calle 5 # 45-20"
                  value={modalCampus.address}
                  onChange={(e) =>
                    setModalCampus((p) => ({ ...p, address: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Responsable</label>
                  <input
                    type="text"
                    value={modalCampus.manager_name}
                    onChange={(e) =>
                      setModalCampus((p) => ({
                        ...p,
                        manager_name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Teléfono</label>
                  <input
                    type="text"
                    value={modalCampus.phone}
                    onChange={(e) =>
                      setModalCampus((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Correo institucional</label>
                <input
                  type="email"
                  value={modalCampus.email}
                  onChange={(e) =>
                    setModalCampus((p) => ({ ...p, email: e.target.value }))
                  }
                />
              </div>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(modalCampus.is_active)}
                  onChange={(e) =>
                    setModalCampus((p) => ({ ...p, is_active: e.target.checked }))
                  }
                />
                <span>Sede activa y disponible para programación</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalCampus(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar sede"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
