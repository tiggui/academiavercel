import { useState } from "react";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import { signInWithEmail } from "../services/authService";

export default function LoginForm({ onSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Ingresa tu correo electrónico y contraseña.");
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await signInWithEmail(email, password);
      if (onSuccess) {
        onSuccess(data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="card">
      <header className="card-header">
        <span className="eyebrow">Academia Vercel · Acceso</span>
        <h1>Iniciar sesión</h1>
        <p className="subtitle">
          Ingresa con tu cuenta de dirección, administración, docente o estudiante.
        </p>
      </header>

      {!isSupabaseConfigured && (
        <div className="alert alert-warning" role="status">
          <strong>Configuración pendiente de Supabase:</strong> configura{" "}
          <code>VITE_SUPABASE_URL</code> y{" "}
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> en <code>.env</code>.
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <form className="registration-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="loginEmail">Correo electrónico</label>
          <input
            id="loginEmail"
            type="email"
            autoComplete="email"
            placeholder="usuario@academiavercel.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="loginPassword">Contraseña</label>
          <div className="password-wrapper">
            <input
              id="loginPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? "Ocultar" : "Ver"}
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting || !isSupabaseConfigured}
        >
          {isSubmitting ? "Ingresando..." : "Ingresar al sistema"}
        </button>
      </form>
    </section>
  );
}
