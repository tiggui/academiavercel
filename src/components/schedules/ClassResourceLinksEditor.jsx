import { useState } from "react";
import { uploadLmsFile } from "../../services/lmsService";

export const CLASS_RESOURCE_TYPE_OPTIONS = [
  { value: "video", label: "Video (YouTube / Vimeo / Link)" },
  { value: "pdf", label: "Documento PDF" },
  { value: "presentacion", label: "Presentación / Diapositivas" },
  { value: "enlace", label: "Enlace / Otro recurso" },
];

export default function ClassResourceLinksEditor({
  resources = [],
  onChange,
  label = "Recursos y enlaces de la clase (Video, PDF u otro)",
}) {
  const [draft, setDraft] = useState({
    title: "",
    type: "video",
    url: "",
  });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function handleAdd() {
    setError("");
    if (!draft.url.trim()) {
      setError("Ingresa el enlace (URL) del recurso.");
      return;
    }
    const nextTitle =
      draft.title.trim() ||
      CLASS_RESOURCE_TYPE_OPTIONS.find((t) => t.value === draft.type)?.label ||
      "Recurso";
    const nextList = [
      ...(Array.isArray(resources) ? resources : []),
      {
        title: nextTitle,
        type: draft.type || "enlace",
        url: draft.url.trim(),
      },
    ];
    onChange(nextList);
    setDraft({ title: "", type: draft.type, url: "" });
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { publicUrl, fileName } = await uploadLmsFile(
        file,
        "class-resources"
      );
      setDraft((prev) => ({
        ...prev,
        title: prev.title || fileName.replace(/\.[^.]+$/, ""),
        type: file.name.toLowerCase().endsWith(".pdf") ? "pdf" : prev.type,
        url: publicUrl,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function handleRemove(index) {
    const nextList = (resources || []).filter((_, i) => i !== index);
    onChange(nextList);
  }

  return (
    <div className="panel" style={{ padding: "0.9rem" }}>
      <strong style={{ display: "block", marginBottom: "0.55rem", fontSize: "0.88rem" }}>
        {label}
      </strong>

      {(resources || []).length > 0 && (
        <div className="breakdown-list" style={{ marginBottom: "0.75rem" }}>
          {resources.map((res, idx) => (
            <div key={`${res.url}-${idx}`} className="breakdown-row">
              <div>
                <div className="title-with-badge">
                  <span className="pill">{res.type}</span>
                  <strong>{res.title}</strong>
                </div>
                <a
                  href={res.url}
                  target="_blank"
                  rel="noreferrer"
                  className="cell-sub"
                  style={{ display: "inline-block", wordBreak: "break-all" }}
                >
                  {res.url}
                </a>
              </div>
              <button
                type="button"
                className="btn-danger btn-xs"
                onClick={() => handleRemove(idx)}
              >
                Quitar
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="form-grid">
        <label>
          <span>Tipo de recurso</span>
          <select
            value={draft.type}
            onChange={(e) => setDraft((p) => ({ ...p, type: e.target.value }))}
          >
            {CLASS_RESOURCE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Título del recurso</span>
          <input
            type="text"
            placeholder="Ej. Guía de clase o video resumen"
            value={draft.title}
            onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
          />
        </label>
        <label className="full-span">
          <span>Enlace (URL de video, PDF, Drive u otro)</span>
          <input
            type="url"
            placeholder="https://..."
            value={draft.url}
            onChange={(e) => setDraft((p) => ({ ...p, url: e.target.value }))}
          />
        </label>
        <label className="full-span">
          <span>O subir archivo PDF / recurso directo</span>
          <input type="file" onChange={handleFileUpload} disabled={uploading} />
        </label>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginTop: "0.5rem", marginBottom: 0 }}>
          {error}
        </div>
      )}

      <div className="row-actions" style={{ marginTop: "0.65rem" }}>
        <button
          type="button"
          className="btn-secondary btn-xs"
          disabled={uploading}
          onClick={handleAdd}
        >
          {uploading ? "Subiendo archivo..." : "+ Agregar link de recurso"}
        </button>
      </div>
    </div>
  );
}
