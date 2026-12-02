import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes("tu-proyecto.supabase.co") &&
    !supabaseKey.includes("tu-publishable-key") &&
    !supabaseKey.includes("tu-anon-public-key")
);

/**
 * Resuelve la URL pública del sitio para confirmaciones de correo y recuperación de clave.
 * Prioriza VITE_SITE_URL si está definido en Vercel/entorno; si no, usa el origen actual del navegador.
 */
export function getAuthRedirectUrl() {
  const configured = import.meta.env.VITE_SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) {
    return configured;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return undefined;
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
