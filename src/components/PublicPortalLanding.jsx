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
import LandingIcon, { BrandMark } from "./public/LandingIcons";
import "./public/publicPortal.css";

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  // Registro / Login al principio del portal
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

  function jumpToAuth(selection = null, targetTab = "register") {
    if (selection) {
      setPreselection(selection);
    }
    setAuthTab(targetTab);
    setMobileMenuOpen(false);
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
    <div className="lp-page">
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#acceso" className="lp-brand">
            <span className="lp-brand-icon">
              <BrandMark size={20} />
            </span>
            <div className="lp-brand-text">
              <span>Portal Académico</span>
              <strong>{catalog.academyName}</strong>
            </div>
          </a>

          <nav className="lp-nav-links" aria-label="Navegación principal">
            <a href="#cursos-virtuales">Cursos virtuales</a>
            <a href="#cursos">Cursos</a>
            <a href="#secciones">Ciclos y horarios</a>
            <a href="#verificar-certificado">Certificados</a>
            <a href="#sedes">Sedes</a>
          </nav>

          <div className="lp-nav-actions">
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => jumpToAuth(null, "login")}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              className="btn-primary btn-xs"
              onClick={() => jumpToAuth(null, "register")}
            >
              Registrarme
            </button>
            <button
              type="button"
              className="lp-mobile-toggle"
              aria-label="Abrir menú"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <LandingIcon name={mobileMenuOpen ? "close" : "menu"} size={20} />
            </button>
          </div>
        </div>

        <div className={`lp-mobile-drawer ${mobileMenuOpen ? "is-open" : ""}`}>
          <a href="#cursos-virtuales" onClick={() => setMobileMenuOpen(false)}>
            Cursos virtuales
          </a>
          <a href="#cursos" onClick={() => setMobileMenuOpen(false)}>
            Cursos académicos
          </a>
          <a href="#secciones" onClick={() => setMobileMenuOpen(false)}>
            Ciclos y horarios
          </a>
          <a
            href="#verificar-certificado"
            onClick={() => setMobileMenuOpen(false)}
          >
            Verificar certificado
          </a>
          <a href="#sedes" onClick={() => setMobileMenuOpen(false)}>
            Sedes
          </a>
          <button
            type="button"
            className="btn-secondary btn-xs"
            onClick={() => jumpToAuth(null, "login")}
          >
            Iniciar sesión
          </button>
        </div>
      </header>

      {/* BLOQUE PRINCIPAL: Presentación + Registro / Inicio de Sesión al principio */}
      <section id="acceso" ref={authSectionRef} className="lp-hero">
        <div className="lp-container lp-hero-grid">
          <div className="lp-hero-left">
            <span className="lp-badge-pill">
              <LandingIcon name="sparkles" size={14} />
              Admisiones abiertas · Presencial y Virtual
            </span>

            <h1 className="lp-hero-title">
              Prepárate, elige tu ciclo y estudia en{" "}
              <span>{catalog.academyName}</span>
            </h1>

            <p className="lp-hero-lead">
              Regístrate en segundos, elige tu ciclo y turno con horario
              publicado, explora cursos virtuales certificados y accede desde un
              solo campus a clases Meet/Zoom, simulacros y calificaciones.
            </p>

            <ul className="lp-feature-list">
              <li>
                <LandingIcon
                  name="calendar"
                  size={17}
                  className="lp-feature-icon"
                />
                <span>Preinscripción directa por ciclo y horario</span>
              </li>
              <li>
                <LandingIcon
                  name="monitor"
                  size={17}
                  className="lp-feature-icon"
                />
                <span>Cursos virtuales con video, PDF y evaluaciones</span>
              </li>
              <li>
                <LandingIcon
                  name="video"
                  size={17}
                  className="lp-feature-icon"
                />
                <span>Clases en vivo integradas por Meet y Zoom</span>
              </li>
              <li>
                <LandingIcon
                  name="award"
                  size={17}
                  className="lp-feature-icon"
                />
                <span>Certificados digitales verificables en línea</span>
              </li>
            </ul>

            <div className="lp-hero-kpis">
              <article className="lp-kpi">
                <span>Ciclos vigentes</span>
                <strong>{catalog.cycles.length}</strong>
              </article>
              <article className="lp-kpi">
                <span>Cursos virtuales</span>
                <strong>{(catalog.virtualCourses || []).length}</strong>
              </article>
              <article className="lp-kpi">
                <span>Asignaturas</span>
                <strong>{catalog.courses.length}</strong>
              </article>
              <article className="lp-kpi">
                <span>Secciones</span>
                <strong>{catalog.sections.length}</strong>
              </article>
            </div>

            <div className="lp-hero-ctas">
              <a href="#cursos-virtuales" className="btn-primary btn-link-btn">
                Explorar cursos virtuales
              </a>
              <a href="#secciones" className="btn-secondary btn-link-btn">
                Ver ciclos y horarios
              </a>
            </div>

            <div className="lp-hero-artwork-frame">
              <img
                src="/images/courses/hero-campus.svg"
                alt="Campus digital Academia Vercel"
              />
            </div>
          </div>

          <div className="lp-auth-box">
            {preselection?.label && authTab === "register" && (
              <div className="lp-preselection-banner">
                <span>
                  <strong>{preselection.label}</strong>
                </span>
                <button
                  type="button"
                  className="btn-secondary btn-xs"
                  onClick={() => setPreselection(null)}
                >
                  Limpiar
                </button>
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
                Registro de estudiante
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === "login"}
                className={`auth-tab ${authTab === "login" ? "is-active" : ""}`}
                onClick={() => setAuthTab("login")}
              >
                Iniciar sesión
              </button>
            </div>

            {authTab === "login" ? (
              <LoginForm />
            ) : catalog.allowSelfRegistration ? (
              <StudentRegistrationForm
                cycles={catalog.cycles}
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

      <section className="lp-steps-band">
        <div className="lp-container lp-steps-grid">
          <div className="lp-step-card">
            <span className="lp-step-num">1</span>
            <div>
              <strong>Elige tu ciclo</strong>
              <span>Revisa fechas, turnos y horarios semanales disponibles.</span>
            </div>
          </div>
          <div className="lp-step-card">
            <span className="lp-step-num">2</span>
            <div>
              <strong>Crea tu cuenta arriba</strong>
              <span>Confirma tu correo electrónico y entra a tu campus.</span>
            </div>
          </div>
          <div className="lp-step-card">
            <span className="lp-step-num">3</span>
            <div>
              <strong>Estudia en línea</strong>
              <span>Materiales PDF, videos, clases en vivo y simulacros.</span>
            </div>
          </div>
          <div className="lp-step-card">
            <span className="lp-step-num">4</span>
            <div>
              <strong>Obtén tu certificado</strong>
              <span>Descarga tu diploma con código único de validación.</span>
            </div>
          </div>
        </div>
      </section>

      <main className="lp-container lp-main">
        {(catalog.virtualCourses || []).length > 0 && (
          <section id="cursos-virtuales">
            <div className="lp-section-head">
              <div>
                <span className="eyebrow">Catálogo virtual · E-learning</span>
                <h2>Cursos virtuales certificados</h2>
                <p className="subtitle">
                  Aprende a tu ritmo con unidades modulares, videos, PDFs,
                  evaluaciones autocalificadas y certificado digital.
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

            <div className="lp-grid-3">
              {filteredVirtualCourses.map((vc) => {
                const vcUnits = (catalog.virtualUnits || []).filter(
                  (u) => u.course_id === vc.id
                );
                const hasPreview = (catalog.virtualPreviews || []).some(
                  (l) => l.course_id === vc.id
                );

                return (
                  <article
                    key={vc.id}
                    className="lp-course-card course-visual-card"
                  >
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
                    <div className="lp-card-actions">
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
                          jumpToAuth(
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

        <section id="secciones">
          <div className="lp-section-head">
            <div>
              <span className="eyebrow">Ciclos, turnos y horarios</span>
              <h2>Ciclos y secciones abiertas</h2>
              <p className="subtitle">
                Consulta el horario semanal de cada sección antes de elegir tu
                ciclo en el registro superior.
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

          <div className="lp-grid-3">
            {filteredSections.map((sec) => {
              const secSchedules = (catalog.schedules || []).filter(
                (item) => item.section_id === sec.id
              );
              return (
                <article key={sec.id} className="lp-course-card">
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
                  <div>
                    <h4>{sec.name}</h4>
                    <p className="subtitle">
                      {sec.academic_cycles?.name || "Ciclo vigente"} ·{" "}
                      {sec.campuses?.name || "Modalidad virtual"} · Aforo{" "}
                      {sec.max_capacity} cupos
                    </p>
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

                  <div className="lp-card-actions">
                    <button
                      type="button"
                      className="btn-primary btn-xs"
                      disabled={!catalog.allowSelfRegistration}
                      onClick={() =>
                        jumpToAuth(
                          {
                            cycleId: sec.cycle_id,
                            sectionId: sec.id,
                            label: `Ciclo y sección seleccionados: ${sec.academic_cycles?.name || "Ciclo"} · ${sec.name} (${sec.shift})`,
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

        <section id="cursos">
          <div className="lp-section-head">
            <div>
              <span className="eyebrow">Plan de estudios</span>
              <h2>Asignaturas del ciclo académico</h2>
              <p className="subtitle">
                Explora los cursos por área curricular que integran nuestros
                ciclos de preparación.
              </p>
            </div>
          </div>

          <div className="toolbar">
            <div className="toolbar-filters">
              <input
                type="search"
                placeholder="Buscar asignatura (Álgebra, Física, Química...)"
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
              Cargando catálogo de asignaturas...
            </div>
          ) : (
            <div className="lp-grid-3">
              {filteredCourses.map((course) => (
                <article
                  key={course.id}
                  className="lp-course-card course-visual-card"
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
                  <div className="title-with-badge">
                    <span
                      className="area-dot"
                      style={{
                        backgroundColor:
                          course.academic_areas?.color_hex || "#3b82f6",
                      }}
                    />
                    <span className="pill">
                      {course.academic_areas?.name || "Área"}
                    </span>
                    <span className="chip">{course.code}</span>
                  </div>
                  <h4>{course.name}</h4>
                  <p className="subtitle">
                    {course.description ||
                      "Curso integral con material PDF, videos y evaluaciones."}
                  </p>
                  <div className="lp-card-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-xs"
                      disabled={!catalog.allowSelfRegistration}
                      onClick={() =>
                        jumpToAuth(
                          {
                            cycleId: catalog.cycles[0]?.id || "",
                            sectionId: catalog.sections[0]?.id || "",
                            label: `Preinscripción sugerida para estudiar ${course.name}`,
                          },
                          "register"
                        )
                      }
                    >
                      Preinscribirme al ciclo
                    </button>
                  </div>
                </article>
              ))}
              {filteredCourses.length === 0 && (
                <p className="subtitle">
                  No se encontraron asignaturas con ese filtro.
                </p>
              )}
            </div>
          )}
        </section>

        <section id="verificar-certificado">
          <div className="lp-cert-panel">
            <div className="lp-section-head" style={{ marginBottom: "0.9rem" }}>
              <div>
                <span className="eyebrow">Transparencia académica</span>
                <h2>Verificador público de certificados</h2>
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

        <section id="sedes">
          <div className="lp-section-head">
            <div>
              <span className="eyebrow">Infraestructura</span>
              <h2>Nuestras sedes</h2>
            </div>
          </div>
          <div className="lp-grid-2">
            {catalog.campuses.map((campus) => (
              <article key={campus.id} className="lp-course-card">
                <div>
                  <code>{campus.code}</code>
                  <h4 style={{ marginTop: "0.45rem" }}>
                    {campus.name} · {campus.city}
                  </h4>
                  <p className="subtitle">{campus.address}</p>
                </div>
                <div className="cell-sub">
                  {campus.phone ? `Tel: ${campus.phone}` : ""}{" "}
                  {campus.email ? `· ${campus.email}` : ""}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div>
            <strong>{catalog.academyName}</strong>
            <div className="subtitle">
              Admisiones y soporte: {catalog.supportEmail}
            </div>
          </div>
          <div className="public-footer-links">
            <a href="#acceso">Registro e ingreso</a>
            <a href="#cursos-virtuales">Cursos virtuales</a>
            <a href="#secciones">Ciclos y horarios</a>
            <a href="#cursos">Asignaturas</a>
            <a href="#verificar-certificado">Verificar certificado</a>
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
                            <strong
                              style={{ display: "block", margin: "0.4rem 0" }}
                            >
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
                  jumpToAuth(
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
