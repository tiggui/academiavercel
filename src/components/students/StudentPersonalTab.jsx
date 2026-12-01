import { useEffect, useState } from "react";
import { PROGRAM_OPTIONS } from "../../services/studentAuth";
import {
  DOCUMENT_TYPE_OPTIONS,
  GENDER_OPTIONS,
  updateStudentPersonalData,
} from "../../services/studentManagementService";

export default function StudentPersonalTab({ student, campuses, onUpdated }) {
  const [form, setForm] = useState({
    full_name: student.full_name || "",
    document_type: student.document_type || "CC",
    document_id: student.document_id || "",
    phone: student.phone || "",
    birth_date: student.birth_date || "",
    gender: student.gender || "",
    address: student.address || "",
    city: student.city || "",
    emergency_contact_name: student.emergency_contact_name || "",
    emergency_contact_phone: student.emergency_contact_phone || "",
    program: student.program || PROGRAM_OPTIONS[0],
    campus_id: student.campus_id || "",
    admission_date: student.admission_date || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setForm({
      full_name: student.full_name || "",
      document_type: student.document_type || "CC",
      document_id: student.document_id || "",
      phone: student.phone || "",
      birth_date: student.birth_date || "",
      gender: student.gender || "",
      address: student.address || "",
      city: student.city || "",
      emergency_contact_name: student.emergency_contact_name || "",
      emergency_contact_phone: student.emergency_contact_phone || "",
      program: student.program || PROGRAM_OPTIONS[0],
      campus_id: student.campus_id || "",
      admission_date: student.admission_date || "",
    });
  }, [student]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (form.full_name.trim().length < 3) {
      setError("El nombre completo debe tener al menos 3 caracteres.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateStudentPersonalData(student.id, form);
      setFeedback("Datos personales y de contacto actualizados.");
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
          <h3>Datos personales y contacto</h3>
          <p className="subtitle">
            Información de identificación, domicilio, programa y contacto de emergencia.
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
            <input type="email" value={student.email} disabled />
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
            <label>Fecha de nacimiento</label>
            <input
              type="date"
              value={form.birth_date}
              onChange={(e) =>
                setForm((p) => ({ ...p, birth_date: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>Género</label>
            <select
              value={form.gender}
              onChange={(e) =>
                setForm((p) => ({ ...p, gender: e.target.value }))
              }
            >
              {GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label>Teléfono / WhatsApp</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) =>
                setForm((p) => ({ ...p, phone: e.target.value }))
              }
            />
          </div>
          <div className="field">
            <label>Ciudad de residencia</label>
            <input
              type="text"
              placeholder="Ej. Bogotá"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            />
          </div>
        </div>

        <div className="field">
          <label>Dirección de residencia</label>
          <input
            type="text"
            placeholder="Dirección completa"
            value={form.address}
            onChange={(e) =>
              setForm((p) => ({ ...p, address: e.target.value }))
            }
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label>Contacto de emergencia</label>
            <input
              type="text"
              placeholder="Nombre completo"
              value={form.emergency_contact_name}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  emergency_contact_name: e.target.value,
                }))
              }
            />
          </div>
          <div className="field">
            <label>Teléfono de emergencia</label>
            <input
              type="text"
              placeholder="+57 300 000 0000"
              value={form.emergency_contact_phone}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  emergency_contact_phone: e.target.value,
                }))
              }
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label>Programa académico</label>
            <select
              value={form.program}
              onChange={(e) =>
                setForm((p) => ({ ...p, program: e.target.value }))
              }
            >
              {PROGRAM_OPTIONS.map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Sede asignada</label>
            <select
              value={form.campus_id}
              onChange={(e) =>
                setForm((p) => ({ ...p, campus_id: e.target.value }))
              }
            >
              <option value="">Sin sede asignada</option>
              {campuses.map((campus) => (
                <option key={campus.id} value={campus.id}>
                  {campus.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label>Fecha de ingreso</label>
          <input
            type="date"
            value={form.admission_date}
            onChange={(e) =>
              setForm((p) => ({ ...p, admission_date: e.target.value }))
            }
          />
        </div>

        <div className="modal-actions">
          <button type="submit" className="btn-primary btn-compact" disabled={saving}>
            {saving ? "Guardando..." : "Guardar datos personales"}
          </button>
        </div>
      </form>
    </section>
  );
}
