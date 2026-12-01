import { useState } from "react";
import { signOut, updateOwnProfile } from "../services/authService";
import { PROGRAM_OPTIONS } from "../services/studentAuth";

export default function StudentPortal({ context, onProfileUpdated }) {
  const { profile } = context;
  const [form, setForm] = useState({
    fullName: profile.full_name || "",
    phone: profile.phone || "",
    documentId: profile.document_id || "",
    program: profile.program || PROGRAM_OPTIONS[0],
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSave(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (form.fullName.trim().length < 3) {
      setError("El nombre completo debe tener al menos 3 caracteres.");
      return;
    }

    setSaving(true);
    try {
      await updateOwnProfile(profile.id, form);
      setMessage("Tus datos personales se actualizaron correctamente.");
      if (onProfileUpdated) {
        await onProfileUpdated();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="portal-shell">
      <section className="card">
        <header className="portal-header">
          <div>
            <span className="eyebrow">
              Academia Vercel · {profile.roles?.name || profile.role_code}
            </span>
            <h1>Mi perfil académico</h1>
            <p className="subtitle">{profile.email}</p>
          </div>
          <button type="button" className="btn-secondary btn-compact" onClick={signOut}>
            Cerrar sesión
          </button>
        </header>

        <div className="alert alert-info">
          Tu cuenta tiene rol <strong>{profile.roles?.name || profile.role_code}</strong>.
          El <strong>Módulo 1. Administración general</strong> está restringido a
          usuarios con rol <code>admin</code> o <code>director</code>.
          <details className="sql-hint">
            <summary>¿Eres el administrador inicial?</summary>
            <p>
              Para habilitar este usuario como administrador en Supabase, ejecuta en el
              SQL Editor:
            </p>
            <code>
              {`update public.user_profiles set role_code = 'admin' where email = '${profile.email}';`}
            </code>
          </details>
        </div>

        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <form className="registration-form" onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="portalName">Nombre completo</label>
            <input
              id="portalName"
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="portalPhone">Teléfono</label>
              <input
                id="portalPhone"
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
            <div className="field">
              <label htmlFor="portalDoc">Documento</label>
              <input
                id="portalDoc"
                type="text"
                value={form.documentId}
                onChange={(e) => setForm((p) => ({ ...p, documentId: e.target.value }))}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="portalProgram">Programa</label>
            <select
              id="portalProgram"
              value={form.program}
              onChange={(e) => setForm((p) => ({ ...p, program: e.target.value }))}
            >
              {PROGRAM_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Guardando..." : "Guardar cambios"}
          </button>
        </form>
      </section>
    </div>
  );
}
