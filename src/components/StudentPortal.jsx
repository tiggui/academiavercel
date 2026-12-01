import { useEffect, useState } from "react";
import { signOut, updateOwnProfile } from "../services/authService";
import { PROGRAM_OPTIONS } from "../services/studentAuth";
import {
  STUDENT_STATUS_OPTIONS,
  fetchStudentFullProfile,
} from "../services/studentManagementService";

export default function StudentPortal({ context, onProfileUpdated }) {
  const { profile } = context;
  const [form, setForm] = useState({
    fullName: profile.full_name || "",
    phone: profile.phone || "",
    documentId: profile.document_id || "",
    program: profile.program || PROGRAM_OPTIONS[0],
  });
  const [studentBundle, setStudentBundle] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (profile.role_code !== "student") return;
    fetchStudentFullProfile(profile.id)
      .then(setStudentBundle)
      .catch(() => {});
  }, [profile.id, profile.role_code]);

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

  const studentRecord = studentBundle?.student;

  return (
    <div className="portal-shell">
      <div className="portal-wide">
        <section className="card portal-card-wide">
          <header className="portal-header">
            <div>
              <span className="eyebrow">
                Academia Vercel · {profile.roles?.name || profile.role_code}
              </span>
              <h1>Mi perfil académico</h1>
              <p className="subtitle">
                {profile.email}
                {studentRecord?.student_code
                  ? ` · Código ${studentRecord.student_code}`
                  : ""}
              </p>
            </div>
            <div className="row-actions">
              {studentRecord && (
                <span className="badge badge-active">
                  Estado:{" "}
                  {STUDENT_STATUS_OPTIONS.find(
                    (s) => s.value === studentRecord.status
                  )?.label || studentRecord.status}
                </span>
              )}
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={signOut}
              >
                Cerrar sesión
              </button>
            </div>
          </header>

          <div className="alert alert-info">
            Tu cuenta tiene rol{" "}
            <strong>{profile.roles?.name || profile.role_code}</strong>. Los
            módulos de administración están restringidos a dirección,
            administración o coordinación.
            <details className="sql-hint">
              <summary>¿Eres el administrador inicial?</summary>
              <p>
                Para habilitar este usuario como administrador en Supabase,
                ejecuta en el SQL Editor:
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
                onChange={(e) =>
                  setForm((p) => ({ ...p, fullName: e.target.value }))
                }
              />
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="portalPhone">Teléfono</label>
                <input
                  id="portalPhone"
                  type="text"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="portalDoc">Documento</label>
                <input
                  id="portalDoc"
                  type="text"
                  value={form.documentId}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, documentId: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="portalProgram">Programa</label>
              <select
                id="portalProgram"
                value={form.program}
                onChange={(e) =>
                  setForm((p) => ({ ...p, program: e.target.value }))
                }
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

        {studentBundle && (
          <div className="portal-grid">
            <section className="panel">
              <h3>Apoderados registrados</h3>
              <div className="breakdown-list">
                {studentBundle.guardians.map((g) => (
                  <div key={g.id} className="breakdown-row">
                    <div>
                      <strong>{g.full_name}</strong>
                      <div className="cell-sub">
                        {g.relationship} · {g.phone}
                      </div>
                    </div>
                  </div>
                ))}
                {studentBundle.guardians.length === 0 && (
                  <p className="subtitle">Sin apoderados registrados aún.</p>
                )}
              </div>
            </section>

            <section className="panel">
              <h3>Historial de matrículas</h3>
              <div className="breakdown-list">
                {studentBundle.enrollments.map((enr) => (
                  <div key={enr.id} className="breakdown-row">
                    <div>
                      <strong>{enr.program}</strong>
                      <div className="cell-sub">
                        {enr.academic_periods?.code || "Sin periodo"} ·{" "}
                        {enr.enrollment_status}
                      </div>
                    </div>
                    <span className="pill">{enr.tuition_status}</span>
                  </div>
                ))}
                {studentBundle.enrollments.length === 0 && (
                  <p className="subtitle">Sin matrículas registradas aún.</p>
                )}
              </div>
            </section>

            <section className="panel portal-span-2">
              <h3>Historial académico</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Periodo</th>
                      <th>Asignatura</th>
                      <th>Nota</th>
                      <th>Resultado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentBundle.academicRecords.map((rec) => (
                      <tr key={rec.id}>
                        <td>
                          <code>{rec.period_label}</code>
                        </td>
                        <td>{rec.subject_name}</td>
                        <td>{rec.final_grade ?? "—"}</td>
                        <td>
                          <span className="pill">{rec.result_status}</span>
                        </td>
                      </tr>
                    ))}
                    {studentBundle.academicRecords.length === 0 && (
                      <tr>
                        <td colSpan={4} className="empty-cell">
                          Aún no tienes registros académicos cargados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
