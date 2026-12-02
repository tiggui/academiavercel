import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchPublicPortalCatalog,
  getCourseImage,
  verifyPublicCertificate,
} from "../services/publicPortalService";
import { getVideoEmbedUrl } from "../services/virtualCoursesService";
import CycleScheduleBoard from "./schedules/CycleScheduleBoard";
import LoginForm from "./LoginForm";
import StudentRegistrationForm from "./StudentRegistrationForm";

export default function PublicPortalLanding() {
  const [catalog, setCatalog] = useState({
    academyName: "Academia Vercel",
    supportEmail: "admisiones@academiavercel.edu",
    allowSelfRegistration: true,
    areas: [],
    courses: [],
    cycles: [],
    sections: [],
    schedules: [],
    campuses: [],
    virtualCourses: [],
    virtualUnits: [],
    virtualPreviews: [],
  });
  const [loading, setLoading] = useState(true);

  // Filtros de cursos virtuales
  const [virtualSearch, setVirtualSearch] = useState("");
  const [virtualPriceFilter, setVirtualPriceFilter] = useState("all");
  const [previewVirtualCourse, setPreviewVirtualCourse] = useState(null);

  // Filtros de catálogo académico y secciones
  const [selectedAreaId, setSelectedAreaId] = useState("all");
  const [courseSearch, setCourseSearch] = useState("");
  const [shiftFilter, setShiftFilter] = useState("all");
  const [modalityFilter, setModalityFilter] = useState("all");

  // Verificación de certificados
  const [certQuery, setCertQuery] = useState("");
  const [certResult, setCertResult] = useState(null);
  const [certError, setCertError] = useState("");
  const [certSearched, setCertSearched] = useState(false);
  const [verifyingCert, setVerifyingCert] = useState(false);

  // Registro / Login
  const [authTab, setAuthTab] = useState("register");
  const [preselection, setPreselection] = useState(null);
  const authSectionRef = useRef(null);

  useEffect(() => {
    fetchPublicPortalCatalog()
      .then(setCatalog)
      .finally(() => setLoading(false));
  }, []);

  const filteredVirtualCourses = useMemo(() => {
    const q = virtualSearch.trim().toLowerCase();
    return (catalog.virtualCourses || []).filter((vc) => {
      const matchSearch =
        !q ||
        vc.title.toLowerCase().includes(q) ||
        (vc.category || "").toLowerCase().includes(q) ||
        (vc.short_description || "").toLowerCase().includes(q);
      const matchPrice =
        virtualPriceFilter === "all" ||
        (virtualPriceFilter === "free" && vc.is_free) ||
        (virtualPriceFilter === "paid" && !vc.is_free);
      return matchSearch && matchPrice;
    });
  }, [catalog.virtualCourses, virtualSearch, virtualPriceFilter]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return catalog.courses.filter((c) => {
      const matchArea =
        selectedAreaId === "all" || c.area_id === selectedAreaId;
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q) ||
        (c.academic_areas?.name || "").toLowerCase().includes(q);
      return matchArea && matchSearch;
    });
  }, [catalog.courses, selectedAreaId, courseSearch]);

  const filteredSections = useMemo(() => {
    return catalog.sections.filter((sec) => {
      const matchShift = shiftFilter === "all" || sec.shift === shiftFilter;
      const matchModality =
        modalityFilter === "all" || sec.modality === modalityFilter;
      return matchShift && matchModality;
    });
  }, [catalog.sections, shiftFilter, modalityFilter]);

  function jumpToEnroll(selection = null, targetTab = "register") {
    if (selection) {
      setPreselection(selection);
    }
    setAuthTab(targetTab);
    authSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  async function handleVerifyCertificate(event) {
    event.preventDefault();
    setCertError("");
    setCertResult(null);
    setCertSearched(false);
    setVerifyingCert(true);
    try {
      const found = await verifyPublicCertificate(certQuery);
      setCertResult(found);
      setCertSearched(true);
    } catch (err) {
      setCertError(err.message);
    } finally {
      setVerifyingCert(false);
    }
  }

  return (
    <div className="public-portal">
      <header className="public-navbar">
        <div className="public-navbar-inner">
          <div className="public-brand">
            <span className="eyebrow" style={{ marginBottom: 0 }}>
              Portal Académico
            </span>
            <strong>{catalog.academyName}</strong>
          </div>

          <nav className="public-nav-links" aria-label="Navegación pública">
            <a href="#cursos-virtuales">Cursos virtuales</a>
            <a href="#cursos">Cursos</a>
            <a href="#secciones">Secciones</a>
            <a href="#verificar-certificado">Certificados</a>
            <a href="#sedes">Sedes</a>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => jumpToEnroll(null, "login")}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() => jumpToEnroll(null, "register")}
            >
              Inscribirme
            </button>
          </nav>
        </div>
      </header>

      <section className="public-hero">
        <div className="public-hero-inner">
          <div className="public-hero-copy">
            <span className="eyebrow">
              Admisiones abiertas · Modalidad presencial y virtual
            </span>
            <h1>
              Prepárate e inscríbete en los cursos de {catalog.academyName}
            </h1>
            <p className="subtitle" style={{ fontSize: "1.02rem" }}>
              Explora nuestros cursos virtuales certificados y ciclos
              académicos presenciales, elige tu turno preferido y accede al
              aula virtual, clases por Meet/Zoom y simulacros con ranking.
            </p>
            <div className="chips-wrap" style={{ marginBottom: "1rem" }}>
              <span className="chip">Aula virtual 24/7</span>
              <span className="chip">Clases Meet y Zoom</span>
              <span className="chip">Simulacros con ranking</span>
              <span className="chip">Certificados verificables</span>
            </div>
            <div className="public-hero-actions">
              <a href="#cursos-virtuales" className="btn-primary btn-link-btn">
                Explorar cursos virtuales
              </a>
              <a href="#cursos" className="btn-secondary btn-link-btn">
                Ver catálogo académico
              </a>
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={() => jumpToEnroll(null, "login")}
              >
                Ya soy estudiante · Ingresar
              </button>
            </div>
          </div>

          <div className="public-hero-visual">
            <div className="public-hero-artwork">
              <img
                src="/images/courses/hero-campus.svg"
                alt="Campus digital Academia Vercel"
              />
            </div>
            <div className="public-hero-stats">
              <article className="kpi-card">
                <span className="kpi-label">Cursos virtuales</span>
                <strong className="kpi-value">
                  {(catalog.virtualCourses || []).length}
                </strong>
                <span className="kpi-meta">Con aula y certificado</span>
              </article>
              <article className="kpi-card">
                <span className="kpi-label">Cursos académicos</span>
                <strong className="kpi-value">{catalog.courses.length}</strong>
                <span className="kpi-meta">
                  En {catalog.areas.length} áreas curriculares
                </span>
              </article>
              <article className="kpi-card">
                <span className="kpi-label">Secciones abiertas</span>
                <strong className="kpi-value">{catalog.sections.length}</strong>
                <span className="kpi-meta">Con horario publicado</span>
              </article>
              <article className="kpi-card">
                <span className="kpi-label">Sedes activas</span>
                <strong className="kpi-value">{catalog.campuses.length}</strong>
                <span className="kpi-meta">Presencial y virtual</span>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section className="public-steps-band">
        <div className="public-steps-grid">
          <div className="public-step-item">
            <span className="pill">Paso 1</span>
            <strong>Explora el catálogo</strong>
            <span>Compara cursos virtuales, ciclos, horarios y sedes.</span>
          </div>
          <div className="public-step-item">
            <span className="pill">Paso 2</span>
            <strong>Regístrate en línea</strong>
            <span>Crea tu cuenta y deja preseleccionado tu curso ideal.</span>
          </div>
          <div className="public-step-item">
            <span className="pill">Paso 3</span>
            <strong>Estudia en el campus</strong>
            <span>Accede a videos, PDFs, tareas, clases en vivo y notas.</span>
          </div>
          <div className="public-step-item">
            <span className="pill">Paso 4</span>
            <strong>Obtén tu certificado</strong>
            <span>Completa tu avance y descarga tu diploma verificable.</span>
          </div>
        </div>
      </section>

      <main className="public-main">
        {(catalog.virtualCourses || []).length > 0 && (
          <section id="cursos-virtuales" className="public-section">
            <div className="panel-header">
              <div>
                <span className="eyebrow">Catálogo virtual · E-learning</span>
                <h2>Cursos virtuales certificados</h2>
                <p className="subtitle">
                  Estudia a tu ritmo con videos, guías PDF, tareas, evaluaciones
                  autocalificadas y certificado digital.
                </p>
              </div>
            </div>

            <div className="toolbar">
              <div className="toolbar-filters">
                <input
                  type="search"
                  placeholder="Buscar curso virtual..."
                  value={virtualSearch}
                  onChange={(e) => setVirtualSearch(e.target.value)}
                />
                <div className="area-filter-pills">
                  <button
                    type="button"
                    className={`subtab-btn ${
                      virtualPriceFilter === "all" ? "is-active" : ""
                    }`}
                    onClick={() => setVirtualPriceFilter("all")}
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    className={`subtab-btn ${
                      virtualPriceFilter === "free" ? "is-active" : ""
                    }`}
                    onClick={() => setVirtualPriceFilter("free")}
                  >
                    Gratuitos
                  </button>
                  <button
                    type="button"
                    className={`subtab-btn ${
                      virtualPriceFilter === "paid" ? "is-active" : ""
                    }`}
                    onClick={() => setVirtualPriceFilter("paid")}
                  >
                    De pago
                  </button>
                </div>
              </div>
            </div>

            <div className="public-cards-grid">
              {filteredVirtualCourses.map((vc) => {
                const vcUnits = (catalog.virtualUnits || []).filter(
                  (u) => u.course_id === vc.id
                );
                const hasPreview = (catalog.virtualPreviews || []).some(
                  (l) => l.course_id === vc.id
                );

                return (
                  <article key={vc.id} className="entity-card course-visual-card">
                    <div className="course-cover-wrap">
                      <img
                        src={getCourseImage(vc)}
                        alt={vc.title}
                        className="course-cover-img"
                        loading="lazy"
                      />
                      <span className="course-cover-badge">
                        {vc.is_free
                          ? "Gratuito"
                          : `${vc.currency} ${Number(vc.price).toFixed(2)}`}
                      </span>
                    </div>
                    <div className="title-with-badge">
                      <span
                        className="area-dot"
                        style={{
                          backgroundColor: vc.cover_color || "#2563eb",
                        }}
                      />
                      <span className="pill">{vc.category}</span>
                      <span className="chip">{vc.estimated_hours} h</span>
                    </div>
                    <h4>{vc.title}</h4>
                    <p className="subtitle">{vc.short_description}</p>
                    <small className="subtitle">
                      {vcUnits.length} unidades temáticas
                      {vc.teachers?.full_name
                        ? ` · Prof. ${vc.teachers.full_name}`
                        : ""}
                      {hasPreview ? " · Incluye clase gratuita" : ""}
                    </small>
                    <div className="row-actions" style={{ marginTop: "0.75rem" }}>
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() => setPreviewVirtualCourse(vc)}
                      >
                        Ver temario
                      </button>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        disabled={!catalog.allowSelfRegistration}
                        onClick={() =>
                          jumpToEnroll(
                            {
                              virtualCourseId: vc.id,
                              program: vc.title,
                              label: `Curso virtual seleccionado: ${vc.title}`,
                            },
                            "register"
                          )
                        }
                      >
                        Solicitar inscripción
                      </button>
                    </div>
                  </article>
                );
              })}
              {filteredVirtualCourses.length === 0 && (
                <p className="subtitle">
                  No se encontraron cursos virtuales con ese filtro.
                </p>
              )}
            </div>
          </section>
        )}

        <section id="cursos" className="public-section">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Catálogo académico</span>
              <h2>Cursos disponibles para inscripción</h2>
              <p className="subtitle">
                Selecciona el curso que te interesa e inicia tu inscripción con
                un clic.
              </p>
            </div>
          </div>

          <div className="toolbar">
            <div className="toolbar-filters">
              <input
                type="search"
                placeholder="Buscar curso (Álgebra, Física, Química...)"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
              />
              <div className="area-filter-pills">
                <button
                  type="button"
                  className={`subtab-btn ${
                    selectedAreaId === "all" ? "is-active" : ""
                  }`}
                  onClick={() => setSelectedAreaId("all")}
                >
                  Todas
                </button>
                {catalog.areas.map((area) => (
                  <button
                    key={area.id}
                    type="button"
                    className={`subtab-btn ${
                      selectedAreaId === area.id ? "is-active" : ""
                    }`}
                    onClick={() => setSelectedAreaId(area.id)}
                  >
                    {area.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="panel panel-state">
              Cargando catálogo de cursos...
            </div>
          ) : (
            <div className="public-cards-grid">
              {filteredCourses.map((course) => (
                <article
                  key={course.id}
                  className="entity-card course-visual-card"
                >
                  <div className="course-cover-wrap">
                    <img
                      src={getCourseImage(course)}
                      alt={course.name}
                      className="course-cover-img"
                      loading="lazy"
                    />
                    <span className="course-cover-badge">
                      {course.weekly_hours} h/sem
                    </span>
                  </div>
                  <div className="entity-card-top">
                    <div>
                      <div className="title-with-badge">
                        <span
                          className="area-dot"
                          style={{
                            backgroundColor:
                              course.academic_areas?.color_hex || "#3b82f6",
                          }}
                        />
                        <span className="pill">
                          {course.academic_areas?.name || "Curso"}
                        </span>
                        <span className="chip">{course.code}</span>
                      </div>
                      <h4>{course.name}</h4>
                      <p className="subtitle">
                        {course.description ||
                          "Curso integral con material PDF, videos y evaluaciones."}
                      </p>
                    </div>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-primary btn-xs"
                      disabled={!catalog.allowSelfRegistration}
                      onClick={() =>
                        jumpToEnroll(
                          {
                            program: course.name,
                            cycleId: catalog.cycles[0]?.id || "",
                            sectionId: catalog.sections[0]?.id || "",
                            label: `Curso seleccionado: ${course.name}`,
                          },
                          "register"
                        )
                      }
                    >
                      Inscribirme en {course.name}
                    </button>
                  </div>
                </article>
              ))}
              {filteredCourses.length === 0 && (
                <p className="subtitle">
                  No se encontraron cursos con ese filtro.
                </p>
              )}
            </div>
          )}
        </section>

        <section id="secciones" className="public-section">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Turnos y modalidades</span>
              <h2>Ciclos y secciones abiertas</h2>
              <p className="subtitle">
                Elige turno mañana, tarde o noche en modalidad presencial o
                virtual.
              </p>
            </div>
          </div>

          <div className="toolbar">
            <div className="toolbar-filters">
              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value)}
              >
                <option value="all">Todos los turnos</option>
                <option value="mañana">Turno mañana</option>
                <option value="tarde">Turno tarde</option>
                <option value="noche">Turno noche</option>
              </select>
              <select
                value={modalityFilter}
                onChange={(e) => setModalityFilter(e.target.value)}
              >
                <option value="all">Todas las modalidades</option>
                <option value="presencial">Presencial</option>
                <option value="virtual">Virtual</option>
              </select>
            </div>
          </div>

          <div className="public-cards-grid">
            {filteredSections.map((sec) => {
              const secSchedules = (catalog.schedules || []).filter(
                (item) => item.section_id === sec.id
              );
              return (
                <article key={sec.id} className="entity-card">
                  <div className="entity-card-top">
                    <div>
                      <div className="title-with-badge">
                        <span className="pill">Turno {sec.shift}</span>
                        <span
                          className={`badge ${
                            sec.modality === "virtual"
                              ? "badge-planned"
                              : "badge-current"
                          }`}
                        >
                          {sec.modality}
                        </span>
                      </div>
                      <h4>{sec.name}</h4>
                      <p className="subtitle">
                        {sec.academic_cycles?.name || "Ciclo vigente"} ·{" "}
                        {sec.campuses?.name || "Modalidad virtual"} · Aforo{" "}
                        {sec.max_capacity} cupos
                      </p>
                    </div>
                  </div>
                  {sec.notes && <p className="subtitle">{sec.notes}</p>}

                  <div className="section-schedule-box">
                    <span className="section-schedule-title">
                      Horario semanal del ciclo
                    </span>
                    <CycleScheduleBoard
                      compact
                      schedules={secSchedules}
                      emptyMessage="Horario por confirmar."
                    />
                  </div>

                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      disabled={!catalog.allowSelfRegistration}
                      onClick={() =>
                        jumpToEnroll(
                          {
                            program:
                              catalog.courses[0]?.name ||
                              "Desarrollo Web Full Stack",
                            cycleId: sec.cycle_id,
                            sectionId: sec.id,
                            label: `Sección seleccionada: ${sec.name} (${sec.shift} · ${sec.modality})`,
                          },
                          "register"
                        )
                      }
                    >
                      Preinscribirme en esta sección
                    </button>
                  </div>
                </article>
              );
            })}
            {filteredSections.length === 0 && (
              <p className="subtitle">
                No hay secciones disponibles con los filtros actuales.
              </p>
            )}
          </div>
        </section>

        <section id="verificar-certificado" className="public-section">
          <div className="panel">
            <div className="panel-header">
              <div>
                <span className="eyebrow">Transparencia académica</span>
                <h3>Verificador público de certificados</h3>
                <p className="subtitle">
                  Valida la autenticidad de un certificado emitido ingresando su
                  código (`CERT-...`) o hash de verificación.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleVerifyCertificate}
              className="verify-cert-form"
            >
              <input
                type="text"
                placeholder="Ej. CERT-2026-0001 o hash de verificación"
                value={certQuery}
                onChange={(e) => setCertQuery(e.target.value)}
              />
              <button
                type="submit"
                className="btn-primary btn-compact"
                disabled={verifyingCert}
              >
                {verifyingCert ? "Verificando..." : "Verificar código"}
              </button>
            </form>

            {certError && (
              <div className="alert alert-error" style={{ marginTop: "0.9rem" }}>
                {certError}
              </div>
            )}

            {certSearched && !certResult && !certError && (
              <div
                className="alert alert-warning"
                style={{ marginTop: "0.9rem" }}
              >
                No se encontró ningún certificado emitido con ese código o hash.
              </div>
            )}

            {certResult && (
              <div
                className="alert alert-success"
                style={{ marginTop: "0.9rem" }}
              >
                <strong>Certificado válido ({certResult.certificate_code})</strong>
                <div>
                  Estudiante: <strong>{certResult.student_name_snapshot}</strong>{" "}
                  · Curso: <strong>{certResult.course_title_snapshot}</strong>
                </div>
                <div>
                  Nota final: {Number(certResult.final_score).toFixed(2)} / 20 ·
                  Avance: {certResult.completion_pct}% ·{" "}
                  {certResult.hours_certified} h certificadas
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="sedes" className="public-section">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Infraestructura</span>
              <h2>Nuestras sedes</h2>
            </div>
          </div>
          <div className="cards-grid">
            {catalog.campuses.map((campus) => (
              <article key={campus.id} className="entity-card">
                <code>{campus.code}</code>
                <h4>
                  {campus.name} · {campus.city}
                </h4>
                <p className="subtitle">{campus.address}</p>
                <div className="cell-sub">
                  {campus.phone ? `Tel: ${campus.phone}` : ""}{" "}
                  {campus.email ? `· ${campus.email}` : ""}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          id="acceso"
          ref={authSectionRef}
          className="public-section public-auth-section"
        >
          <div className="public-auth-grid">
            <aside className="panel public-auth-aside">
              <span className="eyebrow">Ecosistema {catalog.academyName}</span>
              <h2>Tu portal académico y campus virtual en un solo lugar</h2>
              <p className="subtitle">
                Al crear tu cuenta o iniciar sesión obtienes acceso inmediato
                según tu rol en la institución.
              </p>

              <ul className="plain-list public-benefits-list">
                <li>
                  <strong>Cursos virtuales E-learning</strong>
                  <span>Videos, PDFs, tareas, progreso y certificados</span>
                </li>
                <li>
                  <strong>Clases en vivo y asistencia</strong>
                  <span>Enlaces Meet/Zoom y control de tardanzas</span>
                </li>
                <li>
                  <strong>Banco de preguntas y simulacros</strong>
                  <span>Evaluaciones cronometradas con ranking</span>
                </li>
                <li>
                  <strong>Estado de pagos y boletas</strong>
                  <span>Control transparente de pensiones y descuentos</span>
                </li>
              </ul>

              <div className="public-support-box">
                <span className="subtitle">¿Necesitas ayuda para matricularte?</span>
                <strong>{catalog.supportEmail}</strong>
              </div>
            </aside>

            <div className="auth-container" style={{ maxWidth: "100%" }}>
              {preselection?.label && authTab === "register" && (
                <div className="alert alert-info">
                  <strong>{preselection.label}</strong> — Completa tus datos
                  para finalizar tu registro y preinscripción.
                </div>
              )}

              <div className="auth-tabs" role="tablist" aria-label="Modo de acceso">
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === "register"}
                  className={`auth-tab ${
                    authTab === "register" ? "is-active" : ""
                  }`}
                  onClick={() => setAuthTab("register")}
                >
                  Registro e inscripción
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === "login"}
                  className={`auth-tab ${
                    authTab === "login" ? "is-active" : ""
                  }`}
                  onClick={() => setAuthTab("login")}
                >
                  Iniciar sesión
                </button>
              </div>

              {authTab === "login" ? (
                <LoginForm />
              ) : catalog.allowSelfRegistration ? (
                <StudentRegistrationForm
                  courses={catalog.courses}
                  sections={catalog.sections}
                  schedules={catalog.schedules || []}
                  virtualCourses={catalog.virtualCourses || []}
                  preselection={preselection}
                />
              ) : (
                <div className="card">
                  <h2>Autorregistro deshabilitado</h2>
                  <p className="subtitle">
                    La administración ha deshabilitado temporalmente el registro
                    público. Comunícate con {catalog.supportEmail}.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="public-footer">
        <div className="public-footer-inner">
          <div>
            <strong>{catalog.academyName}</strong>
            <div className="subtitle">
              Admisiones y soporte: {catalog.supportEmail}
            </div>
          </div>
          <div className="public-footer-links">
            <a href="#cursos-virtuales">Cursos virtuales</a>
            <a href="#cursos">Catálogo académico</a>
            <a href="#secciones">Secciones</a>
            <a href="#verificar-certificado">Verificar certificado</a>
            <a href="#acceso">Acceso al campus</a>
          </div>
        </div>
      </footer>

      {previewVirtualCourse && (
        <div
          className="modal-backdrop"
          onClick={() => setPreviewVirtualCourse(null)}
        >
          <div
            className="modal-card modal-card-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">
                  {previewVirtualCourse.category} ·{" "}
                  {previewVirtualCourse.estimated_hours} h
                </span>
                <h3>{previewVirtualCourse.title}</h3>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={() => setPreviewVirtualCourse(null)}
              >
                Cerrar
              </button>
            </div>

            <div className="course-cover-wrap" style={{ marginBottom: "0.9rem" }}>
              <img
                src={getCourseImage(previewVirtualCourse)}
                alt={previewVirtualCourse.title}
                className="course-cover-img"
              />
            </div>

            <p className="subtitle">{previewVirtualCourse.short_description}</p>
            {previewVirtualCourse.syllabus_summary && (
              <div className="panel" style={{ marginBottom: "0.9rem" }}>
                <strong>Resumen del sílabo</strong>
                <p className="subtitle" style={{ marginBottom: 0 }}>
                  {previewVirtualCourse.syllabus_summary}
                </p>
              </div>
            )}

            <div className="admin-stack">
              {(catalog.virtualUnits || [])
                .filter((u) => u.course_id === previewVirtualCourse.id)
                .map((unit) => {
                  const unitPreviews = (catalog.virtualPreviews || []).filter(
                    (l) => l.unit_id === unit.id
                  );
                  return (
                    <div key={unit.id} className="entity-card">
                      <strong>
                        Unidad {unit.unit_order}: {unit.title}
                      </strong>
                      {unit.description && (
                        <p className="subtitle">{unit.description}</p>
                      )}
                      {unitPreviews.map((lesson) => {
                        const embed =
                          lesson.lesson_type === "video"
                            ? getVideoEmbedUrl(lesson.video_url)
                            : null;
                        return (
                          <div key={lesson.id} className="panel">
                            <div className="title-with-badge">
                              <span className="badge badge-active">
                                Vista previa gratuita
                              </span>
                              <span className="pill">{lesson.lesson_type}</span>
                            </div>
                            <strong style={{ display: "block", margin: "0.4rem 0" }}>
                              {lesson.title}
                            </strong>
                            {embed && (
                              <div className="video-embed-wrap">
                                <iframe
                                  src={embed}
                                  title={lesson.title}
                                  allowFullScreen
                                />
                              </div>
                            )}
                            {lesson.content_body && (
                              <pre className="lesson-reading-box">
                                {lesson.content_body}
                              </pre>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
            </div>

            <div className="modal-actions" style={{ marginTop: "1rem" }}>
              <button
                type="button"
                className="btn-primary btn-compact"
                disabled={!catalog.allowSelfRegistration}
                onClick={() => {
                  const selected = previewVirtualCourse;
                  setPreviewVirtualCourse(null);
                  jumpToEnroll(
                    {
                      virtualCourseId: selected.id,
                      program: selected.title,
                      label: `Curso virtual seleccionado: ${selected.title}`,
                    },
                    "register"
                  );
                }}
              >
                Solicitar inscripción en este curso
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
