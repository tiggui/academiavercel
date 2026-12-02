import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "academia_theme";
const THEME_EVENT = "academia-theme-change";

export function getInitialTheme() {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage errors
  }
  return "light";
}

export function applyDocumentTheme(theme) {
  if (typeof document === "undefined") return;
  const resolved = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  try {
    window.localStorage.setItem(STORAGE_KEY, resolved);
  } catch {
    // ignore storage errors
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState(getInitialTheme);

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  useEffect(() => {
    function onThemeChange(event) {
      if (event.detail === "light" || event.detail === "dark") {
        setThemeState(event.detail);
      }
    }
    window.addEventListener(THEME_EVENT, onThemeChange);
    return () => window.removeEventListener(THEME_EVENT, onThemeChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      applyDocumentTheme(next);
      window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
      return next;
    });
  }, []);

  return { theme, setTheme: setThemeState, toggleTheme };
}
