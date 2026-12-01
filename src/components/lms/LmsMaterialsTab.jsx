import { useMemo, useState } from "react";
import {
  MATERIAL_TYPE_OPTIONS,
  deleteLmsMaterial,
  getVideoEmbedUrl,
  saveLmsMaterial,
  uploadLmsFile,
} from "../../services/lmsService";

const TYPE_BADGE = {
  pdf: "badge-suspended",
  presentacion: "badge-current",
  video: "badge-planned",
  enlace: "badge-active",
};

export default function LmsMaterialsTab({
  materials,
  sections,
  courses,
  teachers,
  currentUserId,
  defaultTeacherId = "",
  onReload,
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [modalMaterial, setModalMaterial] = useState(null);
  const [previewMaterial, setPreviewMaterial] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const filteredMaterials = useMemo(() => {
    return materials.filter((m) => {
      const matchType = typeFilter === "all" || m.material_type === typeFilter;
      const matchSection =
        sectionFilter === "all" || m.section_id === sectionFilter;
      return matchType && matchSection;
    });
  }, [materials, typeFilter, sectionFilter]);

  async function handleFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadLmsFile(file, "materials");
      setModalMaterial((p) => ({
        ...p,
        resource_url: uploaded.publicUrl,
        file_name: uploaded.fileName,
        title: p.title || uploaded.fileName.replace(/\.[^.]+$/, ""),
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (
      !modalMaterial.section_id ||
      !modalMaterial.title.trim() ||
      !modalMaterial.resource_url.trim()
    ) {
      setError("Sección, título y archivo o URL del recurso son obligatorios.");
      return;
    }

    setSaving(true);
    try {
      await saveLmsMaterial(modalMaterial, currentUserId);
      setModalMaterial(null);
      await onReload();
      setFeedback("Material publicado correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteLmsMaterial(item.id);
      await onReload();
      setFeedback(`Material "${item.title}" eliminado.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Publicación de materiales</h3>
            <p className="subtitle">
              Documentos PDF, presentaciones y videos educativos por sección y curso.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={sections.length === 0}
            onClick={() => {
              setError("");
              setFeedback("");
              setModalMaterial({
                id: null,
                section_id: sections[0]?.id || "",
                course_id: courses[0]?.id || "",
                teacher_id: defaultTeacherId || teachers[0]?.id || "",
                title: "",
                description: "",
                material_type: "pdf",
                resource_url: "",
                file_name: "",
                week_label: "Semana 1",
                is_published: true,
              });
            }}
          >
            + Publicar material
          </button>
        </div>

        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">Todos los tipos</option>
              {MATERIAL_TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
            >
              <option value="all">Todas las secciones</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.shift})
                </option>
              ))}
            </select>
          </div>
        </div>

        {feedback && <div className="alert alert-success">{feedback}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="cards-grid">
          {filteredMaterials.map((item) => {
            const embedUrl =
              item.material_type === "video"
                ? getVideoEmbedUrl(item.resource_url)
                : null;
            return (
              <article key={item.id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <div className="title-with-badge">
                      <span
                        className={`badge ${
                          TYPE_BADGE[item.material_type] || "badge-planned"
                        }`}
                      >
                        {MATERIAL_TYPE_OPTIONS.find(
                          (o) => o.value === item.material_type
                        )?.label || item.material_type}
                      </span>
                      {item.week_label && (
                        <span className="pill">{item.week_label}</span>
                      )}
                      {!item.is_published && (
                        <span className="badge badge-inactive">Borrador</span>
                      )}
                    </div>
                    <h4>{item.title}</h4>
                    <p className="subtitle">
                      {item.academic_courses?.name || "Curso"} ·{" "}
                      {item.academic_sections?.name || "Sección"}
                    </p>
                  </div>
                </div>

                {item.description && (
                  <p className="subtitle">{item.description}</p>
                )}

                <div className="row-actions">
                  {embedUrl ? (
                    <button
                      type="button"
                      className="btn-primary btn-xs"
                      onClick={() => setPreviewMaterial({ ...item, embedUrl })}
                    >
                      Ver video
                    </button>
                  ) : (
                    <a
                      className="btn-primary btn-xs btn-link-btn"
                      href={item.resource_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir recurso
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    onClick={() =>
                      setModalMaterial({
                        ...item,
                        course_id: item.course_id || "",
                        teacher_id: item.teacher_id || "",
                        description: item.description || "",
                        file_name: item.file_name || "",
                        week_label: item.week_label || "",
                      })
                    }
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn-danger btn-xs"
                    disabled={saving}
                    onClick={() => handleDelete(item)}
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            );
          })}
          {filteredMaterials.length === 0 && (
            <p className="subtitle">
              No hay materiales publicados con los filtros actuales.
            </p>
          )}
        </div>
      </section>

      {modalMaterial && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>
                {modalMaterial.id
                  ? "Editar material educativo"
                  : "Publicar material educativo"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setModalMaterial(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSave}>
              <div className="field-row">
                <div className="field">
                  <label>Tipo de material *</label>
                  <select
                    value={modalMaterial.material_type}
                    onChange={(e) =>
                      setModalMaterial((p) => ({
                        ...p,
                        material_type: e.target.value,
                      }))
                    }
                  >
                    {MATERIAL_TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Unidad / Semana</label>
                  <input
                    type="text"
                    placeholder="Semana 1"
                    value={modalMaterial.week_label}
                    onChange={(e) =>
                      setModalMaterial((p) => ({
                        ...p,
                        week_label: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Título del material *</label>
                <input
                  type="text"
                  placeholder="Ej. Guía de Álgebra Lineal - PDF"
                  value={modalMaterial.title}
                  onChange={(e) =>
                    setModalMaterial((p) => ({ ...p, title: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Sección *</label>
                  <select
                    value={modalMaterial.section_id}
                    onChange={(e) =>
                      setModalMaterial((p) => ({
                        ...p,
                        section_id: e.target.value,
                      }))
                    }
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.shift})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Curso</label>
                  <select
                    value={modalMaterial.course_id}
                    onChange={(e) =>
                      setModalMaterial((p) => ({
                        ...p,
                        course_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">General de sección</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Subir archivo a Supabase Storage (PDF, PPTX, MP4...)</label>
                <input
                  type="file"
                  accept=".pdf,.ppt,.pptx,.doc,.docx,.mp4,.webm,image/*"
                  onChange={handleFileUpload}
                />
                {uploading && (
                  <span className="cell-sub">Subiendo archivo...</span>
                )}
              </div>

              <div className="field">
                <label>URL del recurso / video / PDF *</label>
                <input
                  type="url"
                  placeholder="https://... (se autocompleta al subir archivo o pega enlace de YouTube/Slides)"
                  value={modalMaterial.resource_url}
                  onChange={(e) =>
                    setModalMaterial((p) => ({
                      ...p,
                      resource_url: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="field">
                <label>Descripción / Indicaciones</label>
                <textarea
                  rows={2}
                  value={modalMaterial.description}
                  onChange={(e) =>
                    setModalMaterial((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                />
              </div>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={Boolean(modalMaterial.is_published)}
                  onChange={(e) =>
                    setModalMaterial((p) => ({
                      ...p,
                      is_published: e.target.checked,
                    }))
                  }
                />
                <span>Publicado y visible para estudiantes</span>
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalMaterial(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving || uploading}
                >
                  {saving ? "Guardando..." : "Guardar material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewMaterial && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <div>
                <h3>{previewMaterial.title}</h3>
                <p className="subtitle">
                  {previewMaterial.academic_courses?.name || "Video educativo"}
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setPreviewMaterial(null)}
              >
                Cerrar
              </button>
            </header>
            <div className="video-embed-box">
              <iframe
                src={previewMaterial.embedUrl}
                title={previewMaterial.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
