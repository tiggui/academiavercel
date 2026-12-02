import { createClient } from "@supabase/supabase-js";
import {
  getAuthRedirectUrl,
  isSupabaseConfigured,
  supabase,
} from "../lib/supabaseClient";
import { mapSupabaseAuthError } from "./studentAuth";

/**
 * Inicia sesión con correo y contraseña en Supabase Auth.
 */
export async function signInWithEmail(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase no está configurado en el archivo .env.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    const msg = (error.message || "").toLowerCase();
    if (msg.includes("invalid login credentials")) {
      throw new Error("Correo o contraseña incorrectos.");
    }
    if (msg.includes("email not confirmed")) {
      throw new Error(
        "Debes confirmar tu correo electrónico antes de iniciar sesión."
      );
    }
    throw new Error(mapSupabaseAuthError(error));
  }

  return data;
}

/**
 * Cierra la sesión actual.
 */
export async function signOut() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Obtiene el perfil del usuario autenticado, su rol y sus permisos.
 */
export async function fetchCurrentUserContext(userId) {
  if (!supabase || !userId) return null;

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select(
      "id, full_name, email, phone, document_id, program, role_code, campus_id, status, created_at, roles(id, code, name), campuses(id, name, code)"
    )
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  if (!profile) {
    return null;
  }

  let permissions = [];
  if (profile.roles?.id) {
    const { data: rolePerms, error: permsError } = await supabase
      .from("role_permissions")
      .select("permissions(code)")
      .eq("role_id", profile.roles.id);

    if (permsError) {
      throw new Error(permsError.message);
    }

    permissions = (rolePerms || [])
      .map((item) => item.permissions?.code)
      .filter(Boolean);
  }

  return {
    profile,
    permissions,
    isAdmin:
      ["admin", "director"].includes(profile.role_code) &&
      profile.status === "active",
    isStudentManager:
      ["admin", "director", "coordinator"].includes(profile.role_code) &&
      profile.status === "active",
    isTreasuryManager:
      ["admin", "director", "coordinator", "treasury"].includes(
        profile.role_code
      ) && profile.status === "active",
  };
}

/**
 * Permite al usuario autenticado actualizar sus propios datos básicos de perfil.
 */
export async function updateOwnProfile(userId, values) {
  if (!supabase) {
    throw new Error("Supabase no está configurado.");
  }

  const payload = {
    full_name: values.fullName.trim(),
    phone: values.phone.trim() || null,
    document_id: values.documentId.trim() || null,
    program: values.program || null,
  };

  const { data, error } = await supabase
    .from("user_profiles")
    .update(payload)
    .eq("id", userId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/**
 * Crea un cliente efímero sin persistencia de sesión para registrar usuarios desde administración
 * sin cerrar la sesión del administrador actual.
 */
export function createEphemeralAuthClient() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = (
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) {
    throw new Error("Faltan variables de entorno de Supabase.");
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}


/**
 * Envía un correo de recuperación de contraseña al usuario.
 */
export async function requestPasswordReset(email) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Supabase no está configurado en el archivo .env.");
  }
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) {
    throw new Error("Ingresa tu correo electrónico para recuperar el acceso.");
  }
  const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
    redirectTo: getAuthRedirectUrl(),
  });
  if (error) {
    throw new Error(error.message);
  }
}
