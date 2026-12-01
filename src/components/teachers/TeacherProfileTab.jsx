import { useEffect, useState } from "react";
import {
  CONTRACT_TYPE_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  SPECIALTY_SUGGESTIONS,
  TEACHER_STATUS_OPTIONS,
  updateTeacherProfile,
} from "../../services/teacherManagementService";

export default function TeacherProfileTab({ teacher, campuses, onUpdated }) {
  const [form, setForm] = useState({
    full_name: teacher.full_name || "",
    document_type: teacher.document_type || "CC",
    document_id: teacher.document_id || "",
    phone: teacher.phone || "",
    specialty: teacher.specialty || "General",
    academic_degree: teacher.academic_degree || "",
    subjects: (teacher.subjects || []).join(", "),
    contract_type: teacher.contract_type || "tiempo_completo",
    max_weekly_hours: teacher.max_weekly_hours ?? 20,
    campus_id: teacher.campus_id || "",
    hire_date: teacher.hire_date || "",
    status: teacher.status || "activo",
    bio: teacher.bio || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setForm({
      full_name: teacher.full_name || "",
      document_type: teacher.document_type || "CC",
      document_id: teacher.document_id || "",
      phone: teacher.phone || "",
      specialty: teacher.specialty || "General",
      academic_degree: teacher.academic_degree || "",
      subjects: (teacher.subjects || []).join(", "),
      contract_type: teacher.contract_type || "tiempo_completo",
      max_weekly_hours: teacher.max_weekly_hours ?? 20,
      campus_id: teacher.campus_id || "",
      hire_date: teacher.hire_date || "",
      status: teacher.status || "activo",
      bio: teacher.bio || "",
    });
  }, [teacher]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (form.full_name.trim().length < 3) {
      setError("El nombre completo debe tener al menos 3 caracteres.");
      return;
    }
    if (!form.specialty.trim()) {
      setError("La especialidad es obligatoria.");
      return;
    }
    if (!form.max_weekly_hours || Number(form.max_weekly_hours) <= 0) {
      setError("La carga horaria máxima semanal debe ser mayor a 0.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateTeacherProfile(teacher.id, form);
      setFeedback("Perfil, especialidad y asignaturas actualizados.");
      if (onUpdated) {
        onUpdated(updated);
      }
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
          <h3>Perfil, especialidad y asignaturas</h3>
          <p className="subtitle">
            Datos profesionales, áreas de dominio, contrato y tope de carga horaria.
          </p>
        </div>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <form className="registration-form" onSubmit={handleSubmit}>
        <div className="field-row">
          <div className="field">
            <label>Nombre completo *</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) =>
                setForm((p) => ({ ...p, full_name: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>Correo electrónico</label>
            <input type="email" value={teacher.email} disabled />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label>Tipo de documento</label>
            <select
              value={form.document_type}
              onChange={(e) =>
                setForm((p) => ({ ...p, document_type: e.target.value }))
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
              value={form.document_id}
              onChange={(e) =>
                setForm((p) => ({ ...p, document_id: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label>Especialidad principal *</label>
            <input
              type="text"
              list="teacher-specialty-options"
              value={form.specialty}
              onChange={(e) =>
                setForm((p) => ({ ...p, specialty: e.target.value }))
              }
            />
            <datalist id="teacher-specialty-options">
              {SPECIALTY_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
          <div className="field">
            <label>Título académico</label>
            <input
              type="text"
              placeholder="Ej. Ingeniero de Sistemas / MSc"
              value={form.academic_degree}
              onChange={(e) =>
                setForm((p) => ({ ...p, academic_degree: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="field">
          <label>Asignaturas habilitadas (separadas por comas)</label>
          <input
            type="text"
            placeholder="React, TypeScript, Bases de Datos SQL, Node.js"
            value={form.subjects}
            onChange={(e) =>
              setForm((p) => ({ ...p, subjects: e.target.value }))
            }
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label>Tipo de vinculación</label>
            <select
              value={form.contract_type}
              onChange={(e) =>
                setForm((p) => ({ ...p, contract_type: e.target.value }))
              }
            >
              {CONTRACT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Carga horaria máxima semanal (horas) *</label>
            <input
              type="number"
              min={1}
              step="0.5"
              value={form.max_weekly_hours}
              onChange={(e) =>
                setForm((p) => ({ ...p, max_weekly_hours: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label>Sede principal</label>
            <select
              value={form.campus_id}
              onChange={(e) =>
                setForm((p) => ({ ...p, campus_id: e.target.value }))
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
            <label>Estado</label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm((p) => ({ ...p, status: e.target.value }))
              }
            >
              {TEACHER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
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
              value={form.phone}
              onChange={(e) =>
                setForm((p) => ({ ...p, phone: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>Fecha de vinculación</label>
            <input
              type="date"
              value={form.hire_date}
              onChange={(e) =>
                setForm((p) => ({ ...p, hire_date: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="field">
          <label>Perfil / Observaciones</label>
          <textarea
            rows={2}
            value={form.bio}
            onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
          />
        </div>

        <div className="modal-actions">
          <button
            type="submit"
            className="btn-primary btn-compact"
            disabled={saving}
          >
            {saving ? "Guardando..." : "Guardar perfil docente"}
          </button>
        </div>
      </form>
    </section>
  );
}
