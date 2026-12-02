import { useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import {
  registerStudent,
  resendConfirmationEmail,
  validateStudentRegistration,
} from "../services/studentAuth";
import CycleScheduleBoard from "./schedules/CycleScheduleBoard";

const INITIAL_FORM = {
  fullName: "",
  email: "",
  phone: "",
  documentId: "",
  cycleId: "",
  sectionId: "",
  virtualCourseId: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
};

export default function StudentRegistrationForm({
  cycles = [],
  sections = [],
  schedules = [],
  virtualCourses = [],
  preselection = null,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [registrationResult, setRegistrationResult] = useState(null);
  const [resendState, setResendState] = useState({
    loading: false,
    message: "",
    error: "",
  });

  useEffect(() => {
    if (!form.cycleId && cycles.length > 0) {
      setForm((prev) => ({
        ...prev,
        cycleId: prev.cycleId || cycles[0].id,
      }));
    }
  }, [cycles, form.cycleId]);

  useEffect(() => {
    if (!preselection) return;
    setRegistrationResult(null);
    setForm((prev) => ({
      ...prev,
      cycleId: preselection.cycleId ?? (cycles[0]?.id || prev.cycleId),
      sectionId:
        preselection.sectionId !== undefined
          ? preselection.sectionId
          : prev.sectionId,
      virtualCourseId:
        preselection.virtualCourseId !== undefined
          ? preselection.virtualCourseId
          : prev.virtualCourseId,
    }));
  }, [preselection, cycles]);

  const filteredSections = useMemo(() => {
    if (!form.cycleId) return sections;
    const byCycle = sections.filter((s) => s.cycle_id === form.cycleId);
    return byCycle.length > 0 ? byCycle : sections;
  }, [sections, form.cycleId]);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    const nextValue = type === "checkbox" ? checked : value;

    setForm((prev) => {
      if (name === "cycleId") {
        const nextSections = sections.filter((s) => s.cycle_id === value);
        const keepSection = nextSections.some((s) => s.id === prev.sectionId);
        return {
          ...prev,
          cycleId: value,
          sectionId: keepSection ? prev.sectionId : "",
        };
      }
      if (name === "sectionId") {
        const chosen = sections.find((s) => s.id === value);
        return {
          ...prev,
          sectionId: value,
          cycleId: chosen?.cycle_id || prev.cycleId,
        };
      }
      return { ...prev, [name]: nextValue };
    });

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (submitError) {
      setSubmitError("");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError("");

    const validation = validateStudentRegistration(form, {
      requireCycle: cycles.length > 0,
    });
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    const chosenCycle = cycles.find((c) => c.id === form.cycleId);
    const chosenVirtual = virtualCourses.find(
      (vc) => vc.id === form.virtualCourseId
    );
    const cycleName =
      chosenCycle?.name ||
      chosenVirtual?.title ||
      preselection?.program ||
      "Ciclo Académico";

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const result = await registerStudent({
        ...form,
        cycleName,
      });
      setRegistrationResult(result);
      setForm({
        ...INITIAL_FORM,
        cycleId: cycles[0]?.id || "",
      });
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetFlow() {
    if (registrationResult?.session && supabase) {
      await supabase.auth.signOut();
    }
    setRegistrationResult(null);
    setSubmitError("");
    setFieldErrors({});
    setResendState({ loading: false, message: "", error: "" });
  }

  async function handleResendConfirmation(email) {
    setResendState({ loading: true, message: "", error: "" });
    try {
      await resendConfirmationEmail(email);
      setResendState({
        loading: false,
        message: "Correo de confirmación reenviado al sitio actual.",
        error: "",
      });
    } catch (err) {
      setResendState({
        loading: false,
        message: "",
        error: err.message,
      });
    }
  }

  if (registrationResult) {
    const { studentData, needsEmailConfirmation } = registrationResult;
    const chosenSection = sections.find((s) => s.id === studentData.section_id);
    const chosenCycle = cycles.find((c) => c.id === studentData.cycle_id);

    return (
      <section className="card success-card" aria-live="polite">
        <div className="success-badge">Registro y preinscripción completados</div>
        <h2>Bienvenido/a, {studentData.full_name}</h2>
        <p className="subtitle">
          {needsEmailConfirmation
            ? "Tu cuenta de estudiante fue creada. Revisa tu bandeja de entrada para confirmar tu correo electrónico y volver automáticamente al sitio."
            : "Tu cuenta de estudiante fue creada y tu sesión ya está activa."}
        </p>

        {resendState.message && (
          <div className="alert alert-success">{resendState.message}</div>
        )}
        {resendState.error && (
          <div className="alert alert-error">{resendState.error}</div>
        )}

        <dl className="summary-list">
          <div>
            <dt>Correo</dt>
            <dd>{studentData.email}</dd>
          </div>
          <div>
            <dt>Ciclo preinscrito</dt>
            <dd>{chosenCycle?.name || studentData.program}</dd>
          </div>
          {chosenSection && (
            <div>
              <dt>Sección preinscrita</dt>
              <dd>
                {chosenSection.name} ({chosenSection.shift} ·{" "}
                {chosenSection.modality})
              </dd>
            </div>
          )}
          {studentData.phone && (
            <div>
              <dt>Teléfono</dt>
              <dd>{studentData.phone}</dd>
            </div>
          )}
          {studentData.document_id && (
            <div>
              <dt>Documento</dt>
              <dd>{studentData.document_id}</dd>
            </div>
          )}
        </dl>

        <div className="row-actions">
          {needsEmailConfirmation && (
            <button
              type="button"
              className="btn-primary btn-compact"
              disabled={resendState.loading}
              onClick={() => handleResendConfirmation(studentData.email)}
            >
              {resendState.loading
                ? "Reenviando..."
                : "Reenviar correo de confirmación"}
            </button>
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={handleResetFlow}
          >
            Registrar otro estudiante
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card">
      <header className="card-header">
        <span className="eyebrow">Academia Vercel · Inscripción y Registro</span>
        <h1>Registro de Estudiante</h1>
        <p className="subtitle">
          Crea tu cuenta y elige el ciclo y turno al que deseas preinscribirte.
        </p>
      </header>

      {!isSupabaseConfigured && (
        <div className="alert alert-warning" role="status">
          <strong>Configuración pendiente de Supabase:</strong> copia{" "}
          <code>.env.example</code> a <code>.env</code> y completa{" "}
          <code>VITE_SUPABASE_URL</code> y{" "}
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> para habilitar el registro
          real.
        </div>
      )}

      {submitError && (
        <div className="alert alert-error" role="alert">
          {submitError}
        </div>
      )}

      <form className="registration-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="fullName">Nombre completo *</label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="Ej. María Fernanda López"
            value={form.fullName}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.fullName)}
          />
          {fieldErrors.fullName && (
            <span className="field-error">{fieldErrors.fullName}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="email">Correo electrónico *</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="estudiante@correo.com"
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email && (
            <span className="field-error">{fieldErrors.email}</span>
          )}
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="phone">Teléfono / WhatsApp</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="+51 900 123 456"
              value={form.phone}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.phone)}
            />
            {fieldErrors.phone && (
              <span className="field-error">{fieldErrors.phone}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="documentId">Documento de identidad</label>
            <input
              id="documentId"
              name="documentId"
              type="text"
              placeholder="DNI / Carné"
              value={form.documentId}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.documentId)}
            />
            {fieldErrors.documentId && (
              <span className="field-error">{fieldErrors.documentId}</span>
            )}
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="cycleId">Ciclo al que se preinscribe *</label>
            <select
              id="cycleId"
              name="cycleId"
              value={form.cycleId}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.cycleId)}
            >
              {cycles.length === 0 && (
                <option value="">Sin ciclos activos por ahora</option>
              )}
              {cycles.map((cyc) => (
                <option key={cyc.id} value={cyc.id}>
                  {cyc.name} ({cyc.cycle_type})
                </option>
              ))}
            </select>
            {fieldErrors.cycleId && (
              <span className="field-error">{fieldErrors.cycleId}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="sectionId">Sección / Turno (opcional)</label>
            <select
              id="sectionId"
              name="sectionId"
              value={form.sectionId}
              onChange={handleChange}
            >
              <option value="">Elegir sección después</option>
              {filteredSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name} · {sec.shift} ({sec.modality})
                </option>
              ))}
            </select>
          </div>
        </div>

        {form.sectionId && (
          <div className="panel schedule-preview-box">
            <strong style={{ display: "block", marginBottom: "0.45rem" }}>
              Horario del ciclo / sección seleccionada
            </strong>
            <CycleScheduleBoard
              compact
              schedules={schedules.filter(
                (item) => item.section_id === form.sectionId
              )}
              emptyMessage="Esta sección aún no tiene bloques horarios publicados."
            />
          </div>
        )}

        {virtualCourses.length > 0 && (
          <div className="field">
            <label htmlFor="virtualCourseId">
              Curso virtual a solicitar (opcional)
            </label>
            <select
              id="virtualCourseId"
              name="virtualCourseId"
              value={form.virtualCourseId}
              onChange={handleChange}
            >
              <option value="">Ninguno por ahora</option>
              {virtualCourses.map((vc) => (
                <option key={vc.id} value={vc.id}>
                  {vc.title}{" "}
                  {vc.is_free ? "(Gratuito)" : `(${vc.currency} ${vc.price})`}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field-row">
          <div className="field">
            <label htmlFor="password">Contraseña *</label>
            <div className="password-wrapper">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Mínimo 6 caracteres"
                value={form.password}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.password)}
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
              >
                {showPassword ? "Ocultar" : "Ver"}
              </button>
            </div>
            {fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="confirmPassword">Confirmar contraseña *</label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repite tu contraseña"
              value={form.confirmPassword}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
            />
            {fieldErrors.confirmPassword && (
              <span className="field-error">{fieldErrors.confirmPassword}</span>
            )}
          </div>
        </div>

        <div className="checkbox-field">
          <label className="checkbox-label">
            <input
              name="acceptTerms"
              type="checkbox"
              checked={form.acceptTerms}
              onChange={handleChange}
            />
            <span>
              Acepto los términos de servicio y la política de tratamiento de
              datos de la academia.
            </span>
          </label>
          {fieldErrors.acceptTerms && (
            <span className="field-error">{fieldErrors.acceptTerms}</span>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting || !isSupabaseConfigured}
        >
          {isSubmitting
            ? "Registrando e inscribiendo..."
            : form.sectionId
              ? "Crear cuenta y preinscribirme en el ciclo"
              : "Crear cuenta y preinscribirme"}
        </button>
      </form>
    </section>
  );
}
