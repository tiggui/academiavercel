import { useEffect, useMemo, useState } from "react";
import {
  deleteClassroom,
  fetchCampuses,
  fetchClassrooms,
  saveClassroom,
} from "../../services/adminService";

const ROOM_TYPES = [
  { value: "presencial", label: "Presencial" },
  { value: "laboratorio", label: "Laboratorio" },
  { value: "auditorio", label: "Auditorio" },
  { value: "virtual", label: "Virtual / Híbrida" },
];

const EMPTY_CLASSROOM = {
  id: null,
  campus_id: "",
  code: "",
  name: "",
  floor: "",
  capacity: 25,
  room_type: "presencial",
  resources: "",
  is_active: true,
};

export default function ClassroomsView() {
  const [classrooms, setClassrooms] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [campusFilter, setCampusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [modalRoom, setModalRoom] = useState(null);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [roomsData, campusesData] = await Promise.all([
        fetchClassrooms(),
        fetchCampuses(),
      ]);
      setClassrooms(roomsData);
      setCampuses(campusesData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredClassrooms = useMemo(() => {
    return classrooms.filter((room) => {
      const matchCampus =
        campusFilter === "all" || room.campus_id === campusFilter;
      const matchType = typeFilter === "all" || room.room_type === typeFilter;
      return matchCampus && matchType;
    });
  }, [classrooms, campusFilter, typeFilter]);

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!modalRoom.campus_id) {
      setError("Selecciona la sede a la que pertenece el aula.");
      return;
    }
    if (!modalRoom.code.trim() || !modalRoom.name.trim()) {
      setError("El código y el nombre del aula son obligatorios.");
      return;
    }
    if (!modalRoom.capacity || Number(modalRoom.capacity) <= 0) {
      setError("La capacidad debe ser mayor a 0.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveClassroom(modalRoom);
      setModalRoom(null);
      await loadData();
      setFeedback(`Aula "${saved.name}" guardada correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(room) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteClassroom(room.id);
      setClassrooms((prev) => prev.filter((r) => r.id !== room.id));
      setFeedback(`Aula "${room.name}" eliminada.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={campusFilter}
              onChange={(e) => setCampusFilter(e.target.value)}
              aria-label="Filtrar por sede"
            >
              <option value="all">Todas las sedes</option>
              {campuses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filtrar por tipo de aula"
            >
              <option value="all">Todos los tipos</option>
              {ROOM_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn-primary btn-compact"
            onClick={() => {
              setError("");
              setFeedback("");
              setModalRoom({
                ...EMPTY_CLASSROOM,
                campus_id: campuses[0]?.id || "",
              });
            }}
          >
            + Nueva aula
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="panel-state">Cargando aulas...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Aula</th>
                  <th>Sede</th>
                  <th>Tipo</th>
                  <th>Capacidad</th>
                  <th>Recursos</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredClassrooms.map((room) => (
                  <tr key={room.id}>
                    <td>
                      <strong>{room.name}</strong>
                      <div className="cell-sub">
                        <code>{room.code}</code>
                        {room.floor ? ` · ${room.floor}` : ""}
                      </div>
                    </td>
                    <td>{room.campuses?.name || "—"}</td>
                    <td>
                      {ROOM_TYPES.find((t) => t.value === room.room_type)?.label ||
                        room.room_type}
                    </td>
                    <td>{room.capacity} cupos</td>
                    <td>
                      <div className="chips-wrap">
                        {(room.resources || []).map((res) => (
                          <span key={res} className="chip">
                            {res}
                          </span>
                        ))}
                        {(!room.resources || room.resources.length === 0) && "—"}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          room.is_active ? "badge-active" : "badge-inactive"
                        }`}
                      >
                        {room.is_active ? "Disponible" : "Inactiva"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary btn-xs"
                          onClick={() =>
                            setModalRoom({
                              ...room,
                              floor: room.floor || "",
                              resources: (room.resources || []).join(", "),
                            })
                          }
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="btn-danger btn-xs"
                          disabled={saving}
                          onClick={() => handleDelete(room)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredClassrooms.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-cell">
                      No hay aulas registradas para los filtros seleccionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalRoom && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>{modalRoom.id ? "Editar aula" : "Nueva aula"}</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalRoom(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field">
                <label>Sede *</label>
                <select
                  value={modalRoom.campus_id}
                  onChange={(e) =>
                    setModalRoom((p) => ({ ...p, campus_id: e.target.value }))
                  }
                >
                  <option value="">Selecciona una sede</option>
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Código *</label>
                  <input
                    type="text"
                    placeholder="LAB-302"
                    value={modalRoom.code}
                    onChange={(e) =>
                      setModalRoom((p) => ({ ...p, code: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Tipo de aula</label>
                  <select
                    value={modalRoom.room_type}
                    onChange={(e) =>
                      setModalRoom((p) => ({ ...p, room_type: e.target.value }))
                    }
                  >
                    {ROOM_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Nombre del aula *</label>
                <input
                  type="text"
                  placeholder="Laboratorio de Inteligencia Artificial"
                  value={modalRoom.name}
                  onChange={(e) =>
                    setModalRoom((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Capacidad *</label>
                  <input
                    type="number"
                    min={1}
                    value={modalRoom.capacity}
                    onChange={(e) =>
                      setModalRoom((p) => ({ ...p, capacity: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Piso / Ubicación</label>
                  <input
                    type="text"
                    placeholder="Piso 3"
                    value={modalRoom.floor}
                    onChange={(e) =>
                      setModalRoom((p) => ({ ...p, floor: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Equipamiento (separado por comas)</label>
                <input
                  type="text"
                  placeholder="Proyector, 25 PCs, Tablero digital"
                  value={modalRoom.resources}
                  onChange={(e) =>
                    setModalRoom((p) => ({ ...p, resources: e.target.value }))
                  }
                />
              </div>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(modalRoom.is_active)}
                  onChange={(e) =>
                    setModalRoom((p) => ({ ...p, is_active: e.target.checked }))
                  }
                />
                <span>Aula disponible para asignación</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalRoom(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar aula"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
