import { useCallback, useEffect, useMemo, useState } from "react";
import { MATERIAL_TYPE_OPTIONS, uploadLmsFile } from "../../services/lmsService";
import {
  PLATFORM_OPTIONS,
  VIRTUAL_STATUS_OPTIONS,
  addVirtualSessionMaterial,
  deleteVirtualSession,
  deleteVirtualSessionMaterial,
  fetchVirtualClassesBundle,
  isValidMeetingUrl,
  recordVirtualSessionAccess,
  saveVirtualSession,
  updateVirtualSessionStatus,
} from "../../services/virtualClassService";

const STATUS_BADGE = {
  programada: "badge-planned",
  en_vivo: "badge-active",
  realizada: "badge-current",
  cancelada: "badge-suspended",
};

export default function VirtualClassesModuleView({
  currentUserId,
  currentUserRole = "admin",
  defaultTeacherId = "",
}) {
  const [subTab, setSubTab] = useState("upcoming");
  const [bundle, setBundle] = useState({
    sessions: [],
    sections: [],
    courses: [],
    teachers: [],
    schedules: [],
    lmsMaterials: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [platformFilter, setPlatformFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");

  const [sessionModal, setSessionModal] = useState(null);
  const [materialsModalSessionId, setMaterialsModalSessionId] = useState(null);
  const [newMaterialForm, setNewMaterialForm] = useState({
    title: "",
    material_type: "pdf",
    resource_url: "",
    file_name: "",
    lms_material_id: "",
  });
  const [closeModal, setCloseModal] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchVirtualClassesBundle();
      setBundle(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const metrics = useMemo(() => {
    const active = bundle.sessions.filter((s) =>
      ["programada", "en_vivo"].includes(s.status)
    );
    const completed = bundle.sessions.filter((s) => s.status === "realizada");
    const totalMaterials = bundle.sessions.reduce(
      (sum, s) => sum + (s.virtual_session_materials?.length || 0),
      0
    );

    return {
      upcomingCount: active.length,
      liveCount: bundle.sessions.filter((s) => s.status === "en_vivo").length,
      completedCount: completed.length,
      totalMaterials,
    };
  }, [bundle.sessions]);

  const filteredSessions = useMemo(() => {
    return bundle.sessions.filter((s) => {
      const matchTab =
        subTab === "upcoming"
          ? ["programada", "en_vivo"].includes(s.status)
          : ["realizada", "cancelada"].includes(s.status);
      const matchPlatform =
        platformFilter === "all" || s.platform === platformFilter;
      const matchSection =
        sectionFilter === "all" || s.section_id === sectionFilter;
      return matchTab && matchPlatform && matchSection;
    });
  }, [bundle.sessions, subTab, platformFilter, sectionFilter]);

  const materialsModalSession = useMemo(
    () =>
      bundle.sessions.find((s) => s.id === materialsModalSessionId) || null,
    [bundle.sessions, materialsModalSessionId]
  );

  function openNewSessionModal() {
    setError("");
    setFeedback("");
    setSessionModal({
      id: null,
      class_schedule_id: "",
      section_id: bundle.sections[0]?.id || "",
      course_id: bundle.courses[0]?.id || "",
      teacher_id: defaultTeacherId || bundle.teachers[0]?.id || "",
      title: "",
      topic: "",
      platform: "google_meet",
      meeting_url: "",
      meeting_code: "",
      session_date: new Date().toISOString().slice(0, 10),
      start_time: "18:30",
      end_time: "20:00",
      status: "programada",
      recording_url: "",
      attendance_count: "",
      summary_notes: "",
    });
  }

  async function handleSaveSession(event) {
    event.preventDefault();
    setError("");
    setFeedback("");

    if (!sessionModal.section_id || !sessionModal.title.trim()) {
      setError("La sección y el título de la sesión son obligatorios.");
      return;
    }
    if (!isValidMeetingUrl(sessionModal.meeting_url)) {
      setError(
        "Ingresa un enlace válido de Google Meet o Zoom (ej. https://meet.google.com/...)."
      );
      return;
    }
    if (sessionModal.end_time <= sessionModal.start_time) {
      setError("La hora de fin debe ser posterior a la hora de inicio.");
      return;
    }

    setSaving(true);
    try {
      await saveVirtualSession(sessionModal, currentUserId);
      setSessionModal(null);
      await loadAll();
      setFeedback("Sesión virtual guardada correctamente.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSession(session) {
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await deleteVirtualSession(session.id);
      await loadAll();
      setFeedback(`Sesión "${session.title}" eliminada.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLaunchMeeting(session) {
    setError("");
    try {
      if (session.status === "programada") {
        await updateVirtualSessionStatus(session.id, { status: "en_vivo" });
      }
      if (currentUserId) {
        await recordVirtualSessionAccess(
          session.id,
          currentUserId,
          currentUserRole,
          "inicio_docente"
        );
      }
      window.open(session.meeting_url, "_blank", "noopener,noreferrer");
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleFinishSession(event) {
    event.preventDefault();
    if (!closeModal) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      await updateVirtualSessionStatus(closeModal.id, {
        status: "realizada",
        recording_url: closeModal.recording_url?.trim() || null,
        attendance_count:
          closeModal.attendance_count === "" ||
          closeModal.attendance_count === null
            ? null
            : Number(closeModal.attendance_count),
        summary_notes: closeModal.summary_notes?.trim() || null,
      });
      if (currentUserId) {
        await recordVirtualSessionAccess(
          closeModal.id,
          currentUserId,
          currentUserRole,
          "cierre_sesion"
        );
      }
      setCloseModal(null);
      await loadAll();
      setFeedback("Clase virtual registrada en el historial.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleMaterialFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadLmsFile(file, "virtual-sessions");
      setNewMaterialForm((p) => ({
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

  async function handleAddMaterial(event) {
    event.preventDefault();
    if (!materialsModalSessionId) return;
    if (!newMaterialForm.title.trim() || !newMaterialForm.resource_url.trim()) {
      setError("Título y archivo o URL del material son obligatorios.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await addVirtualSessionMaterial(
        materialsModalSessionId,
        newMaterialForm,
        currentUserId
      );
      setNewMaterialForm({
        title: "",
        material_type: "pdf",
        resource_url: "",
        file_name: "",
        lms_material_id: "",
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveMaterial(materialId) {
    setSaving(true);
    setError("");
    try {
      await deleteVirtualSessionMaterial(materialId);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Sesiones programadas</span>
          <strong className="kpi-value">{metrics.upcomingCount}</strong>
          <span className="kpi-meta">
            {metrics.liveCount} en vivo ahora
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Plataformas</span>
          <strong className="kpi-value kpi-value-sm">Meet / Zoom</strong>
          <span className="kpi-meta">Videoconferencia integrada</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Clases realizadas</span>
          <strong className="kpi-value">{metrics.completedCount}</strong>
          <span className="kpi-meta">Registradas en historial</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Material de sesiones</span>
          <strong className="kpi-value">{metrics.totalMaterials}</strong>
          <span className="kpi-meta">PDFs, slides y recursos adjuntos</span>
        </article>
      </div>

      {feedback && <div className="alert alert-success">{feedback}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${subTab === "upcoming" ? "is-active" : ""}`}
          onClick={() => setSubTab("upcoming")}
        >
          Sesiones programadas y en vivo ({metrics.upcomingCount})
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "history" ? "is-active" : ""}`}
          onClick={() => setSubTab("history")}
        >
          Historial de clases realizadas ({metrics.completedCount})
        </button>
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="toolbar-filters">
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
            >
              <option value="all">Google Meet y Zoom</option>
              {PLATFORM_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>

            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
            >
              <option value="all">Todas las secciones</option>
              {bundle.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.shift})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn-primary btn-compact"
            disabled={bundle.sections.length === 0}
            onClick={openNewSessionModal}
          >
            + Crear sesión virtual
          </button>
        </div>

        {loading ? (
          <div className="panel-state">Cargando clases virtuales...</div>
        ) : (
          <div className="cards-grid">
            {filteredSessions.map((ses) => {
              const materials = ses.virtual_session_materials || [];
              const logsCount = ses.virtual_session_logs?.length || 0;
              return (
                <article key={ses.id} className="entity-card">
                  <div className="entity-card-top">
                    <div>
                      <div className="title-with-badge">
                        <span
                          className={`badge ${
                            ses.platform === "google_meet"
                              ? "badge-active"
                              : "badge-planned"
                          }`}
                        >
                          {PLATFORM_OPTIONS.find(
                            (p) => p.value === ses.platform
                          )?.label || ses.platform}
                        </span>
                        <span
                          className={`badge ${
                            STATUS_BADGE[ses.status] || "badge-planned"
                          }`}
                        >
                          {VIRTUAL_STATUS_OPTIONS.find(
                            (st) => st.value === ses.status
                          )?.label || ses.status}
                        </span>
                      </div>
                      <h4>{ses.title}</h4>
                      <p className="subtitle">
                        {ses.session_date} · {ses.start_time.slice(0, 5)}–
                        {ses.end_time.slice(0, 5)} ·{" "}
                        {ses.academic_sections?.name}
                      </p>
                    </div>
                  </div>

                  <div className="cell-sub">
                    <div>
                      Curso: <strong>{ses.academic_courses?.name || "General"}</strong>{" "}
                      · Prof. {ses.teachers?.full_name || "Por asignar"}
                    </div>
                    {ses.topic && <div>Tema: {ses.topic}</div>}
                    {ses.meeting_code && (
                      <div>
                        Código/ID: <code>{ses.meeting_code}</code>
                      </div>
                    )}
                    {ses.summary_notes && (
                      <div>Resumen: {ses.summary_notes}</div>
                    )}
                    <div>
                      Materiales: <strong>{materials.length}</strong> · Accesos
                      registrados: <strong>{logsCount}</strong>
                      {ses.attendance_count !== null &&
                      ses.attendance_count !== undefined
                        ? ` · Asistentes: ${ses.attendance_count}`
                        : ""}
                    </div>
                  </div>

                  <div className="row-actions">
                    {["programada", "en_vivo"].includes(ses.status) && (
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        onClick={() => handleLaunchMeeting(ses)}
                      >
                        {ses.status === "en_vivo"
                          ? "Entrar a la clase"
                          : "Iniciar clase"}
                      </button>
                    )}

                    {ses.recording_url && (
                      <a
                        href={ses.recording_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-primary btn-xs btn-link-btn"
                      >
                        Ver grabación
                      </a>
                    )}

                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() => {
                        setError("");
                        setMaterialsModalSessionId(ses.id);
                      }}
                    >
                      Material ({materials.length})
                    </button>

                    {["programada", "en_vivo"].includes(ses.status) && (
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() =>
                          setCloseModal({
                            id: ses.id,
                            title: ses.title,
                            recording_url: ses.recording_url || "",
                            attendance_count: ses.attendance_count ?? "",
                            summary_notes: ses.summary_notes || "",
                          })
                        }
                      >
                        Registrar realizada
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      onClick={() =>
                        setSessionModal({
                          ...ses,
                          class_schedule_id: ses.class_schedule_id || "",
                          course_id: ses.course_id || "",
                          teacher_id: ses.teacher_id || "",
                          topic: ses.topic || "",
                          meeting_code: ses.meeting_code || "",
                          start_time: ses.start_time.slice(0, 5),
                          end_time: ses.end_time.slice(0, 5),
                          recording_url: ses.recording_url || "",
                          attendance_count: ses.attendance_count ?? "",
                          summary_notes: ses.summary_notes || "",
                        })
                      }
                    >
                      Editar
                    </button>

                    <button
                      type="button"
                      className="btn-danger btn-xs"
                      disabled={saving}
                      onClick={() => handleDeleteSession(ses)}
                    >
                      Eliminar
                    </button>
                  </div>
                </article>
              );
            })}
            {filteredSessions.length === 0 && (
              <p className="subtitle">
                No hay sesiones virtuales en esta vista.
              </p>
            )}
          </div>
        )}
      </section>

      {sessionModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <h3>
                {sessionModal.id
                  ? "Editar sesión virtual"
                  : "Crear y programar sesión virtual"}
              </h3>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setSessionModal(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleSaveSession}>
              {bundle.schedules.length > 0 && !sessionModal.id && (
                <div className="field">
                  <label>Vincular a clase programada (opcional)</label>
                  <select
                    value={sessionModal.class_schedule_id}
                    onChange={(e) => {
                      const sch = bundle.schedules.find(
                        (item) => item.id === e.target.value
                      );
                      setSessionModal((p) => ({
                        ...p,
                        class_schedule_id: e.target.value,
                        section_id: sch ? sch.section_id : p.section_id,
                        course_id: sch ? sch.course_id : p.course_id,
                        teacher_id: sch ? sch.teacher_id || "" : p.teacher_id,
                        start_time: sch
                          ? sch.start_time.slice(0, 5)
                          : p.start_time,
                        end_time: sch ? sch.end_time.slice(0, 5) : p.end_time,
                        meeting_url: sch?.meeting_link || p.meeting_url,
                        title:
                          p.title ||
                          (sch
                            ? `Clase Virtual: ${sch.academic_courses?.name}`
                            : ""),
                      }));
                    }}
                  >
                    <option value="">Sesión independiente</option>
                    {bundle.schedules.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.academic_sections?.name} ·{" "}
                        {sch.academic_courses?.name} (
                        {sch.start_time.slice(0, 5)}–{sch.end_time.slice(0, 5)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field-row">
                <div className="field">
                  <label>Título de la sesión *</label>
                  <input
                    type="text"
                    placeholder="Ej. Álgebra - Ecuaciones cuadráticas en vivo"
                    value={sessionModal.title}
                    onChange={(e) =>
                      setSessionModal((p) => ({ ...p, title: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Plataforma *</label>
                  <select
                    value={sessionModal.platform}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        platform: e.target.value,
                      }))
                    }
                  >
                    {PLATFORM_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Enlace de videoconferencia (Meet o Zoom) *</label>
                  <input
                    type="url"
                    placeholder={
                      sessionModal.platform === "google_meet"
                        ? "https://meet.google.com/abc-defg-hij"
                        : "https://zoom.us/j/123456789"
                    }
                    value={sessionModal.meeting_url}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        meeting_url: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Código / Passcode (opcional)</label>
                  <input
                    type="text"
                    placeholder="ID o clave de sala"
                    value={sessionModal.meeting_code}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        meeting_code: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Sección *</label>
                  <select
                    value={sessionModal.section_id}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        section_id: e.target.value,
                      }))
                    }
                  >
                    {bundle.sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.shift})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Curso</label>
                  <select
                    value={sessionModal.course_id}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        course_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">General</option>
                    {bundle.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Docente</label>
                  <select
                    value={sessionModal.teacher_id}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        teacher_id: e.target.value,
                      }))
                    }
                  >
                    <option value="">Por asignar</option>
                    {bundle.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Fecha *</label>
                  <input
                    type="date"
                    value={sessionModal.session_date}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        session_date: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Hora inicio *</label>
                  <input
                    type="time"
                    value={sessionModal.start_time}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        start_time: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Hora fin *</label>
                  <input
                    type="time"
                    value={sessionModal.end_time}
                    onChange={(e) =>
                      setSessionModal((p) => ({
                        ...p,
                        end_time: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label>Tema / Agenda</label>
                <input
                  type="text"
                  value={sessionModal.topic}
                  onChange={(e) =>
                    setSessionModal((p) => ({ ...p, topic: e.target.value }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSessionModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar sesión"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {materialsModalSession && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-lg">
            <header className="modal-header">
              <div>
                <h3>Material de la sesión</h3>
                <p className="subtitle">{materialsModalSession.title}</p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setMaterialsModalSessionId(null)}
              >
                Cerrar
              </button>
            </header>

            <div className="breakdown-list" style={{ marginBottom: "1rem" }}>
              {(materialsModalSession.virtual_session_materials || []).map(
                (mat) => (
                  <div key={mat.id} className="breakdown-row">
                    <div>
                      <strong>{mat.title}</strong>
                      <div className="cell-sub">
                        <span className="pill">{mat.material_type}</span>{" "}
                        <a
                          href={mat.resource_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-link"
                        >
                          Abrir recurso
                        </a>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-danger btn-xs"
                      disabled={saving}
                      onClick={() => handleRemoveMaterial(mat.id)}
                    >
                      Quitar
                    </button>
                  </div>
                )
              )}
              {(materialsModalSession.virtual_session_materials || [])
                .length === 0 && (
                <p className="subtitle">
                  Esta sesión aún no tiene materiales adjuntos.
                </p>
              )}
            </div>

            <form className="registration-form" onSubmit={handleAddMaterial}>
              <div className="modal-section-divider">
                <span>Adjuntar material a esta sesión</span>
              </div>

              {bundle.lmsMaterials.length > 0 && (
                <div className="field">
                  <label>Vincular material del LMS (opcional)</label>
                  <select
                    value={newMaterialForm.lms_material_id}
                    onChange={(e) => {
                      const found = bundle.lmsMaterials.find(
                        (m) => m.id === e.target.value
                      );
                      setNewMaterialForm((p) => ({
                        ...p,
                        lms_material_id: e.target.value,
                        title: found ? found.title : p.title,
                        material_type: found
                          ? found.material_type
                          : p.material_type,
                        resource_url: found
                          ? found.resource_url
                          : p.resource_url,
                        file_name: found ? found.file_name || "" : p.file_name,
                      }));
                    }}
                  >
                    <option value="">Subir o enlazar uno nuevo</option>
                    {bundle.lmsMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title} ({m.material_type})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="field-row">
                <div className="field">
                  <label>Título del material *</label>
                  <input
                    type="text"
                    value={newMaterialForm.title}
                    onChange={(e) =>
                      setNewMaterialForm((p) => ({
                        ...p,
                        title: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="field">
                  <label>Tipo</label>
                  <select
                    value={newMaterialForm.material_type}
                    onChange={(e) =>
                      setNewMaterialForm((p) => ({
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
              </div>

              <div className="field">
                <label>Subir archivo</label>
                <input type="file" onChange={handleMaterialFileUpload} />
                {uploading && (
                  <span className="cell-sub">Subiendo archivo...</span>
                )}
              </div>

              <div className="field">
                <label>URL del recurso *</label>
                <input
                  type="url"
                  value={newMaterialForm.resource_url}
                  onChange={(e) =>
                    setNewMaterialForm((p) => ({
                      ...p,
                      resource_url: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="submit"
                  className="btn-primary btn-compact"
                  disabled={saving || uploading}
                >
                  {saving ? "Adjuntando..." : "+ Adjuntar a sesión"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {closeModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <div>
                <h3>Registrar clase realizada</h3>
                <p className="subtitle">{closeModal.title}</p>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setCloseModal(null)}
              >
                Cerrar
              </button>
            </header>

            <form className="registration-form" onSubmit={handleFinishSession}>
              <div className="field">
                <label>URL de grabación (opcional)</label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/... o YouTube/Zoom"
                  value={closeModal.recording_url}
                  onChange={(e) =>
                    setCloseModal((p) => ({
                      ...p,
                      recording_url: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="field">
                <label>Asistentes conectados</label>
                <input
                  type="number"
                  min={0}
                  value={closeModal.attendance_count}
                  onChange={(e) =>
                    setCloseModal((p) => ({
                      ...p,
                      attendance_count: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="field">
                <label>Resumen de la sesión realizada</label>
                <textarea
                  rows={3}
                  placeholder="Temas cubiertos, acuerdos o tareas asignadas..."
                  value={closeModal.summary_notes}
                  onChange={(e) =>
                    setCloseModal((p) => ({
                      ...p,
                      summary_notes: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCloseModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Guardando..." : "Marcar como realizada"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
