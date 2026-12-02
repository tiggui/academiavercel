import {
  getAuthRedirectUrl,
  isSupabaseConfigured,
  supabase,
} from "../lib/supabaseClient";

export const PROGRAM_OPTIONS = [
  "Desarrollo Web Full Stack",
  "React y Next.js Avanzado",
  "Backend con Node.js y Supabase",
  "Diseño UI/UX para Aplicaciones",
  "Ciencia de Datos con Python",
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Valida los campos del formulario de registro de estudiante.
 */
export function validateStudentRegistration(values, options = {}) {
  const errors = {};
  const fullName = values.fullName.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const documentId = values.documentId.trim();

  if (fullName.length < 3) {
    errors.fullName = "Ingresa tu nombre completo (mínimo 3 caracteres).";
  }

  if (!EMAIL_REGEX.test(email)) {
    errors.email = "Ingresa un correo electrónico válido.";
  }

  if (phone && !/^[+\d\s()-]{7,20}$/.test(phone)) {
    errors.phone = "Ingresa un número de teléfono válido.";
  }

  if (documentId && documentId.length < 5) {
    errors.documentId = "El documento debe tener al menos 5 caracteres.";
  }

  if (options.requireCycle && !values.cycleId && !values.virtualCourseId) {
    errors.cycleId = "Selecciona el ciclo al que te preinscribes.";
  }

  if (values.password.length < 6) {
    errors.password = "La contraseña debe tener al menos 6 caracteres.";
  }

  if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Las contraseñas no coinciden.";
  }

  if (!values.acceptTerms) {
    errors.acceptTerms = "Debes aceptar los términos para registrarte.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Traduce errores comunes de Supabase Auth a mensajes claros en español.
 */
export function mapSupabaseAuthError(error) {
  const message = (error?.message || "").toLowerCase();

  if (message.includes("user already registered")) {
    return "Ya existe una cuenta registrada con ese correo electrónico.";
  }
  if (message.includes("password should be at least")) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  if (message.includes("unable to validate email") || message.includes("invalid email")) {
    return "El formato del correo electrónico no es válido.";
  }
  if (message.includes("rate limit") || message.includes("too many requests")) {
    return "Se realizaron demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  }
  if (message.includes("failed to fetch") || message.includes("network")) {
    return "No se pudo conectar con Supabase. Verifica tu conexión y las variables de entorno.";
  }

  return error?.message || "Ocurrió un error al registrar al estudiante.";
}

/**
 * Registra un nuevo estudiante en Supabase Auth con sus datos académicos en metadata.
 */
export async function registerStudent(formValues) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      "Supabase no está configurado. Agrega VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en tu archivo .env."
    );
  }

  const normalizedEmail = formValues.email.trim().toLowerCase();
  const resolvedProgram =
    formValues.cycleName?.trim() ||
    formValues.program?.trim() ||
    PROGRAM_OPTIONS[0];
  const metadata = {
    full_name: formValues.fullName.trim(),
    phone: formValues.phone.trim() || null,
    document_id: formValues.documentId.trim() || null,
    program: resolvedProgram,
    cycle_id: formValues.cycleId || null,
    section_id: formValues.sectionId || null,
    virtual_course_id: formValues.virtualCourseId || null,
  };

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: formValues.password,
    options: {
      data: metadata,
      emailRedirectTo: getAuthRedirectUrl(),
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }

  // Cuando la confirmación de email está activa, Supabase devuelve identities vacío si el correo ya existía.
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error("Ya existe una cuenta registrada con ese correo electrónico.");
  }

  return {
    user: data.user,
    session: data.session,
    needsEmailConfirmation: !data.session,
    studentData: {
      email: normalizedEmail,
      ...metadata,
    },
  };
}

/**
 * Reenvía el correo de confirmación usando la URL pública actual como destino.
 */
export async function resendConfirmationEmail(email) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase no está configurado.");
  }
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) {
    throw new Error("Correo electrónico inválido.");
  }
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: normalized,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
    },
  });
  if (error) {
    throw new Error(mapSupabaseAuthError(error));
  }
}
