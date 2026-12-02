import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyDocumentTheme, getInitialTheme } from "./lib/theme";
import App from "./App.jsx";
import "./index.css";

applyDocumentTheme(getInitialTheme());

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
