import { useEffect, useMemo, useState } from "react";
import {
  createUserAccount,
  fetchCampuses,
  fetchRolesAndPermissions,
  fetchUsers,
  updateUserProfile,
} from "../../services/adminService";

const STATUS_OPTIONS = [
  { value: "active", label: "Activo" },
  { value: "inactive", label: "Inactivo" },
  { value: "suspended", label: "Suspendido" },
];

const EMPTY_CREATE_FORM = {
  full_name: "",
  email: "",
  password: "",
  phone: "",
  document_id: "",
  program: "",
  role_code: "coordinator",
  campus_id: "",
  status: "active",
};

export default function UsersManagement() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [usersData, rolesData, campusesData] = await Promise.all([
        fetchUsers(),
        fetchRolesAndPermissions(),
        fetchCampuses(),
      ]);
      setUsers(usersData);
      setRoles(rolesData.roles);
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

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q ||
        (u.full_name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.document_id || "").toLowerCase().includes(q);
      const matchesRole = roleFilter === "all" || u.role_code === roleFilter;
      const matchesStatus = statusFilter === "all" || u.status === statusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  function openEdit(user) {
    setFeedback("");
    setError("");
    setEditingUser(user);
    setEditForm({
      full_name: user.full_name || "",
      phone: user.phone || "",
      document_id: user.document_id || "",
      program: user.program || "",
      role_code: user.role_code || "student",
      campus_id: user.campus_id || "",
      status: user.status || "active",
    });
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editForm.full_name.trim()) {
      setError("El nombre completo es obligatorio.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const updated = await updateUserProfile(editingUser.id, editForm);
      setUsers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setEditingUser(null);
      setFeedback(`Usuario ${updated.email} actualizado correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateUser(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (createForm.full_name.trim().length < 3) {
      setError("Ingresa un nombre completo válido.");
      return;
    }
    if (!createForm.email.trim()) {
      setError("Ingresa el correo electrónico.");
      return;
    }
    if (createForm.password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setSaving(true);
    try {
      const result = await createUserAccount(createForm);
      setUsers((prev) => [result.profile, ...prev]);
      setShowCreateModal(false);
      setCreateForm(EMPTY_CREATE_FORM);
      setFeedback(
        result.needsEmailConfirmation
          ? `Usuario ${result.profile.email} creado. Debe confirmar su correo para iniciar sesión.`
          : `Usuario ${result.profile.email} creado y activado.`
      );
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
            <input
              type="search"
              placeholder="Buscar por nombre, correo o documento..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filtrar por rol"
            >
              <option value="all">Todos los roles</option>
              {roles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar por estado"
            >
              <option value="all">Todos los estados</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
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
              setShowCreateModal(true);
            }}
          >
            + Nuevo usuario
          </button>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="panel-state">Cargando usuarios...</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Documento / Teléfono</th>
                  <th>Rol</th>
                  <th>Sede</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.full_name || "Sin nombre"}</strong>
                      <div className="cell-sub">{user.email}</div>
                    </td>
                    <td>
                      <div>{user.document_id || "—"}</div>
                      <div className="cell-sub">{user.phone || "Sin teléfono"}</div>
                    </td>
                    <td>
                      <span className="pill">
                        {user.roles?.name || user.role_code}
                      </span>
                    </td>
                    <td>{user.campuses?.name || "Sin sede"}</td>
                    <td>
                      <span className={`badge badge-${user.status}`}>
                        {STATUS_OPTIONS.find((s) => s.value === user.status)
                          ?.label || user.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() => openEdit(user)}
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      No se encontraron usuarios con los filtros actuales.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingUser && editForm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <div>
                <h3>Editar usuario</h3>
                <p className="subtitle">{editingUser.email}</p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setEditingUser(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSaveEdit}>
              <div className="field">
                <label>Nombre completo *</label>
                <input
                  type="text"
                  value={editForm.full_name}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, full_name: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Rol asignado</label>
                  <select
                    value={editForm.role_code}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, role_code: e.target.value }))
                    }
                  >
                    {roles.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Estado</label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, status: e.target.value }))
                    }
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Sede</label>
                  <select
                    value={editForm.campus_id}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, campus_id: e.target.value }))
                    }
                  >
                    <option value="">Sin sede asignada</option>
                    {campuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Teléfono</label>
                  <input
                    type="text"
                    value={editForm.phone}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Documento</label>
                  <input
                    type="text"
                    value={editForm.document_id}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, document_id: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Programa / Área</label>
                  <input
                    type="text"
                    value={editForm.program}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, program: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setEditingUser(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <div>
                <h3>Crear nuevo usuario</h3>
                <p className="subtitle">
                  Registra personal administrativo, docentes o estudiantes.
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setShowCreateModal(false)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleCreateUser}>
              <div className="field">
                <label>Nombre completo *</label>
                <input
                  type="text"
                  value={createForm.full_name}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, full_name: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Correo electrónico *</label>
                  <input
                    type="email"
                    value={createForm.email}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, email: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Contraseña temporal *</label>
                  <input
                    type="password"
                    placeholder="Mínimo 6 caracteres"
                    value={createForm.password}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, password: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Rol</label>
                  <select
                    value={createForm.role_code}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, role_code: e.target.value }))
                    }
                  >
                    {roles.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Sede</label>
                  <select
                    value={createForm.campus_id}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, campus_id: e.target.value }))
                    }
                  >
                    <option value="">Sin sede asignada</option>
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
                  <label>Teléfono</label>
                  <input
                    type="text"
                    value={createForm.phone}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, phone: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Documento</label>
                  <input
                    type="text"
                    value={createForm.document_id}
                    onChange={(e) =>
                      setCreateForm((p) => ({
                        ...p,
                        document_id: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Creando..." : "Crear usuario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
