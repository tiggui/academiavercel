import { useEffect, useMemo, useState } from "react";
import {
  deleteRole,
  fetchRolesAndPermissions,
  saveRole,
  updateRolePermissions,
} from "../../services/adminService";

const EMPTY_ROLE = { id: null, code: "", name: "", description: "" };

export default function RolesPermissionsView() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [rolePermissions, setRolePermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [draftPermissionIds, setDraftPermissionIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [roleModal, setRoleModal] = useState(null);

  async function loadData(preserveSelectedId = null) {
    setLoading(true);
    setError("");
    try {
      const data = await fetchRolesAndPermissions();
      setRoles(data.roles);
      setPermissions(data.permissions);
      setRolePermissions(data.rolePermissions);

      const targetId =
        preserveSelectedId || selectedRoleId || data.roles[0]?.id || null;
      setSelectedRoleId(targetId);
      setDraftPermissionIds(
        data.rolePermissions
          .filter((rp) => rp.role_id === targetId)
          .map((rp) => rp.permission_id)
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const permissionsByModule = useMemo(() => {
    const groups = new Map();
    for (const perm of permissions) {
      if (!groups.has(perm.module)) {
        groups.set(perm.module, []);
      }
      groups.get(perm.module).push(perm);
    }
    return Array.from(groups.entries());
  }, [permissions]);

  function handleSelectRole(roleId) {
    setSelectedRoleId(roleId);
    setFeedback("");
    setError("");
    setDraftPermissionIds(
      rolePermissions
        .filter((rp) => rp.role_id === roleId)
        .map((rp) => rp.permission_id)
    );
  }

  function togglePermission(permissionId) {
    setDraftPermissionIds((prev) =>
      prev.includes(permissionId)
        ? prev.filter((id) => id !== permissionId)
        : [...prev, permissionId]
    );
  }

  async function handleSavePermissions() {
    if (!selectedRoleId) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await updateRolePermissions(selectedRoleId, draftPermissionIds);
      setRolePermissions((prev) => [
        ...prev.filter((rp) => rp.role_id !== selectedRoleId),
        ...draftPermissionIds.map((permission_id) => ({
          role_id: selectedRoleId,
          permission_id,
        })),
      ]);
      setFeedback(`Permisos actualizados para el rol ${selectedRole?.name}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRole(event) {
    event.preventDefault();
    if (!roleModal.name.trim() || (!roleModal.id && !roleModal.code.trim())) {
      setError("El código y el nombre del rol son obligatorios.");
      return;
    }

    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const saved = await saveRole(roleModal);
      setRoleModal(null);
      await loadData(saved.id);
      setFeedback(`Rol "${saved.name}" guardado correctamente.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRole(role) {
    if (role.is_system) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteRole(role.id);
      await loadData();
      setFeedback(`Rol "${role.name}" eliminado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="panel-state">Cargando roles y permisos...</div>;
  }

  return (
    <div className="admin-stack">
      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="roles-layout">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Roles</h3>
              <p className="subtitle">{roles.length} roles definidos</p>
            </div>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() => setRoleModal(EMPTY_ROLE)}
            >
              + Nuevo rol
            </button>
          </div>

          <div className="role-list">
            {roles.map((role) => (
              <div
                key={role.id}
                className={`role-item ${
                  selectedRoleId === role.id ? "is-selected" : ""
                }`}
              >
                <button
                  type="button"
                  className="role-select-btn"
                  onClick={() => handleSelectRole(role.id)}
                >
                  <strong>{role.name}</strong>
                  <span>
                    <code>{role.code}</code>
                    {role.is_system ? " · Sistema" : " · Personalizado"}
                  </span>
                </button>
                <div className="role-item-actions">
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() => setRoleModal(role)}
                  >
                    Editar
                  </button>
                  {!role.is_system && (
                    <button
                      type="button"
                      className="btn-danger btn-xs"
                      onClick={() => handleDeleteRole(role)}
                    >
                      Eliminar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          {selectedRole ? (
            <>
              <div className="panel-header">
                <div>
                  <h3>Permisos de: {selectedRole.name}</h3>
                  <p className="subtitle">
                    {selectedRole.description ||
                      "Selecciona los permisos habilitados para este rol."}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-primary btn-compact"
                  disabled={saving}
                  onClick={handleSavePermissions}
                >
                  {saving ? "Guardando..." : "Guardar permisos"}
                </button>
              </div>

              <div className="permissions-groups">
                {permissionsByModule.map(([moduleName, modulePerms]) => (
                  <div key={moduleName} className="permission-group">
                    <div className="permission-group-header">
                      <strong>{moduleName}</strong>
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => {
                          const moduleIds = modulePerms.map((p) => p.id);
                          const allSelected = moduleIds.every((id) =>
                            draftPermissionIds.includes(id)
                          );
                          setDraftPermissionIds((prev) =>
                            allSelected
                              ? prev.filter((id) => !moduleIds.includes(id))
                              : Array.from(new Set([...prev, ...moduleIds]))
                          );
                        }}
                      >
                        {modulePerms.every((p) =>
                          draftPermissionIds.includes(p.id)
                        )
                          ? "Quitar todos"
                          : "Marcar todos"}
                      </button>
                    </div>

                    <div className="permission-items">
                      {modulePerms.map((perm) => (
                        <label key={perm.id} className="permission-checkbox">
                          <input
                            type="checkbox"
                            checked={draftPermissionIds.includes(perm.id)}
                            onChange={() => togglePermission(perm.id)}
                          />
                          <div>
                            <strong>{perm.name}</strong>
                            <span>{perm.description}</span>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="subtitle">Selecciona un rol para editar sus permisos.</p>
          )}
        </section>
      </div>

      {roleModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h3>{roleModal.id ? "Editar rol" : "Nuevo rol personalizado"}</h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setRoleModal(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSaveRole}>
              <div className="field">
                <label>Código interno *</label>
                <input
                  type="text"
                  placeholder="ej. secretary"
                  disabled={Boolean(roleModal.id)}
                  value={roleModal.code}
                  onChange={(e) =>
                    setRoleModal((p) => ({ ...p, code: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label>Nombre visible *</label>
                <input
                  type="text"
                  placeholder="Ej. Secretaría Académica"
                  value={roleModal.name}
                  onChange={(e) =>
                    setRoleModal((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label>Descripción</label>
                <textarea
                  rows={3}
                  value={roleModal.description || ""}
                  onChange={(e) =>
                    setRoleModal((p) => ({ ...p, description: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setRoleModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar rol"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
