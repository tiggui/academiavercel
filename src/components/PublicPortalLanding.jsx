import { useEffect, useMemo, useRef, useState } from "react";
import { fetchPublicPortalCatalog } from "../services/publicPortalService";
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
    campuses: [],
    virtualCourses: [],
    virtualUnits: [],
  });
  const [loading, setLoading] = useState(true);
  const [selectedAreaId, setSelectedAreaId] = useState("all");
  const [courseSearch, setCourseSearch] = useState("");
  const [authTab, setAuthTab] = useState("register");
  const [preselection, setPreselection] = useState(null);

  const authSectionRef = useRef(null);

  useEffect(() => {
    fetchPublicPortalCatalog()
      .then(setCatalog)
      .finally(() => setLoading(false));
  }, []);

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

  function jumpToEnroll(selection = null, targetTab = "register") {
    if (selection) {
      setPreselection(selection);
    }
    setAuthTab(targetTab);
    authSectionRef.current?.scrollIntoView({ behavior: "smooth" });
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
            <a href="#secciones">Ciclos y secciones</a>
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
              Explora nuestras áreas curriculares, elige tu turno (mañana, tarde
              o noche), regístrate en línea y accede al aula virtual, clases por
              Meet/Zoom y simulacros con ranking.
            </p>
            <div className="public-hero-actions">
              <a href="#cursos" className="btn-primary btn-link-btn">
                Ver cursos disponibles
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

          <div className="public-hero-stats">
            <article className="kpi-card">
              <span className="kpi-label">Áreas académicas</span>
              <strong className="kpi-value">{catalog.areas.length}</strong>
              <span className="kpi-meta">Matemática, Ciencias, Letras</span>
            </article>
            <article className="kpi-card">
              <span className="kpi-label">Cursos activos</span>
              <strong className="kpi-value">{catalog.courses.length}</strong>
              <span className="kpi-meta">Inscripción directa en línea</span>
            </article>
            <article className="kpi-card">
              <span className="kpi-label">Secciones abiertas</span>
              <strong className="kpi-value">{catalog.sections.length}</strong>
              <span className="kpi-meta">Mañana, tarde y noche</span>
            </article>
            <article className="kpi-card">
              <span className="kpi-label">Sedes activas</span>
              <strong className="kpi-value">{catalog.campuses.length}</strong>
              <span className="kpi-meta">Presencial y virtual</span>
            </article>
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

            <div className="public-cards-grid">
              {catalog.virtualCourses.map((vc) => {
                const vcUnits = (catalog.virtualUnits || []).filter(
                  (u) => u.course_id === vc.id
                );
                return (
                  <article key={vc.id} className="entity-card">
                    <div className="title-with-badge">
                      <span
                        className="area-dot"
                        style={{
                          backgroundColor: vc.cover_color || "#2563eb",
                        }}
                      />
                      <span className="pill">{vc.category}</span>
                      <span className="chip">{vc.estimated_hours} h</span>
                      {vc.is_free ? (
                        <span className="badge badge-active">Gratuito</span>
                      ) : (
                        <span className="chip">
                          {vc.currency} {Number(vc.price).toFixed(2)}
                        </span>
                      )}
                    </div>
                    <h4>{vc.title}</h4>
                    <p className="subtitle">{vc.short_description}</p>
                    <small className="subtitle">
                      {vcUnits.length} unidades temáticas
                      {vc.teachers?.full_name
                        ? ` · Prof. ${vc.teachers.full_name}`
                        : ""}
                    </small>
                    <div className="row-actions" style={{ marginTop: "0.75rem" }}>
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
                        Solicitar inscripción virtual
                      </button>
                    </div>
                  </article>
                );
              })}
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
            <div className="panel panel-state">Cargando catálogo de cursos...</div>
          ) : (
            <div className="public-cards-grid">
              {filteredCourses.map((course) => (
                <article key={course.id} className="entity-card">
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
                        <span className="chip">{course.weekly_hours} h/sem</span>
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

          <div className="public-cards-grid">
            {catalog.sections.map((sec) => (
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
            ))}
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
          <div className="auth-container" style={{ margin: "0 auto" }}>
            {preselection?.label && authTab === "register" && (
              <div className="alert alert-info">
                <strong>{preselection.label}</strong> — Completa tus datos para
                finalizar tu registro y preinscripción.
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
                courses={catalog.courses}
                sections={catalog.sections}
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
        </section>
      </main>

      <footer className="public-footer">
        <span>{catalog.academyName}</span>
        <span>Soporte y admisiones: {catalog.supportEmail}</span>
      </footer>
    </div>
  );
}
