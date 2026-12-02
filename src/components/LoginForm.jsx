import { useState } from "react";
import { isSupabaseConfigured } from "../lib/supabaseClient";
import {
  requestPasswordReset,
  signInWithEmail,
} from "../services/authService";

export default function LoginForm({ onSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (recoveryMode) {
      if (!email.trim()) {
        setError("Ingresa tu correo para enviarte el enlace de recuperación.");
        return;
      }
      setIsSubmitting(true);
      try {
        await requestPasswordReset(email);
        setFeedback(
          "Si el correo existe en Academia Vercel, recibirás un enlace para restablecer tu contraseña."
        );
      } catch (err) {
        setError(err.message);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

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
        <span className="eyebrow">Academia Vercel · Acceso unificado</span>
        <h1>{recoveryMode ? "Recuperar contraseña" : "Iniciar sesión"}</h1>
        <p className="subtitle">
          {recoveryMode
            ? "Te enviaremos un enlace seguro a tu correo registrado."
            : "Ingresa según tu perfil asignado para abrir tu panel correspondiente."}
        </p>
        <div className="chips-wrap" style={{ marginTop: "0.65rem" }}>
          <span className="chip">Estudiante</span>
          <span className="chip">Docente</span>
          <span className="chip">Coordinación</span>
          <span className="chip">Tesorería</span>
          <span className="chip">Dirección</span>
        </div>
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

      {feedback && (
        <div className="alert alert-success" role="status">
          {feedback}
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

        {!recoveryMode && (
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
        )}

        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting || !isSupabaseConfigured}
        >
          {isSubmitting
            ? "Procesando..."
            : recoveryMode
              ? "Enviar enlace de recuperación"
              : "Ingresar al sistema"}
        </button>

        <div className="login-aux-row">
          <button
            type="button"
            className="text-link-btn"
            onClick={() => {
              setRecoveryMode((prev) => !prev);
              setError("");
              setFeedback("");
            }}
          >
            {recoveryMode
              ? "← Volver a iniciar sesión"
              : "¿Olvidaste tu contraseña?"}
          </button>
        </div>
      </form>
    </section>
  );
}
