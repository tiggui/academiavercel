import { useCallback, useEffect, useState } from "react";
import { fetchVirtualAcademyBundle } from "../../services/virtualCoursesService";
import VirtualCatalogAdminTab from "./VirtualCatalogAdminTab";
import VirtualCourseBuilderTab from "./VirtualCourseBuilderTab";
import VirtualEnrollmentsTab from "./VirtualEnrollmentsTab";
import VirtualPaymentsTab from "./VirtualPaymentsTab";
import VirtualClassroomGradingTab from "./VirtualClassroomGradingTab";
import VirtualTrackingTab from "./VirtualTrackingTab";
import VirtualCertificatesTab from "./VirtualCertificatesTab";

const TABS = [
  { id: "vcatalog", label: "Catálogo virtual" },
  { id: "vcourses", label: "Gestión de cursos" },
  { id: "venrollments", label: "Inscripciones virtuales" },
  { id: "vpayments", label: "Pagos virtuales" },
  { id: "vclassroom", label: "Aula virtual" },
  { id: "vtracking", label: "Seguimiento" },
  { id: "vcertificates", label: "Certificados" },
];

export default function VirtualAcademyModuleView({
  currentUserId,
  initialTab = "vcatalog",
  isTreasuryOnly = false,
  isTeacherOnly = false,
}) {
  const [subTab, setSubTab] = useState(initialTab);
  const [selectedCourseToManage, setSelectedCourseToManage] = useState("");
  const [bundle, setBundle] = useState({
    courses: [],
    units: [],
    lessons: [],
    answerKeys: [],
    enrollments: [],
    payments: [],
    submissions: [],
    certificates: [],
    teachers: [],
    students: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialTab) {
      setSubTab(initialTab);
    }
  }, [initialTab]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchVirtualAcademyBundle();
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

  const visibleTabs = TABS.filter((t) => {
    if (isTreasuryOnly) {
      return ["vcatalog", "venrollments", "vpayments"].includes(t.id);
    }
    if (isTeacherOnly) {
      return [
        "vcatalog",
        "vcourses",
        "vclassroom",
        "vtracking",
        "vcertificates",
      ].includes(t.id);
    }
    return true;
  });

  const canManageEnrollments = !isTeacherOnly;
  const canManageTreasury = !isTeacherOnly;
  const canEditCourses = !isTreasuryOnly;

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Cursos virtuales</span>
          <strong className="kpi-value">{bundle.courses.length}</strong>
          <span className="kpi-meta">
            {bundle.courses.filter((c) => c.is_published).length} publicados
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Inscripciones</span>
          <strong className="kpi-value">{bundle.enrollments.length}</strong>
          <span className="kpi-meta">
            {bundle.enrollments.filter((e) => e.access_granted).length} con acceso
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Pagos por verificar</span>
          <strong className="kpi-value">
            {
              bundle.payments.filter(
                (p) => p.payment_status === "pendiente_verificacion"
              ).length
            }
          </strong>
          <span className="kpi-meta">
            {bundle.payments.filter((p) => p.payment_status === "verificado").length}{" "}
            verificados
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Certificados emitidos</span>
          <strong className="kpi-value">
            {bundle.certificates.filter((c) => c.status === "emitido").length}
          </strong>
          <span className="kpi-meta">Diplomas verificables</span>
        </article>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`subtab-btn ${subTab === tab.id ? "is-active" : ""}`}
            onClick={() => setSubTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="panel panel-state">
          Cargando plataforma de cursos virtuales...
        </div>
      ) : (
        <>
          {subTab === "vcatalog" && (
            <VirtualCatalogAdminTab
              courses={bundle.courses}
              units={bundle.units}
              lessons={bundle.lessons}
              enrollments={bundle.enrollments}
              canEditCourses={canEditCourses}
              onReload={loadAll}
              onSelectCourseToManage={(courseId) => {
                setSelectedCourseToManage(courseId);
                setSubTab("vcourses");
              }}
            />
          )}
          {subTab === "vcourses" && canEditCourses && (
            <VirtualCourseBuilderTab
              courses={bundle.courses}
              units={bundle.units}
              lessons={bundle.lessons}
              answerKeys={bundle.answerKeys}
              teachers={bundle.teachers}
              currentUserId={currentUserId}
              initialSelectedCourseId={selectedCourseToManage}
              onReload={loadAll}
            />
          )}
          {subTab === "venrollments" && canManageEnrollments && (
            <VirtualEnrollmentsTab
              enrollments={bundle.enrollments}
              courses={bundle.courses}
              students={bundle.students}
              currentUserId={currentUserId}
              canManage={canManageEnrollments}
              onReload={loadAll}
            />
          )}
          {subTab === "vpayments" && canManageTreasury && (
            <VirtualPaymentsTab
              payments={bundle.payments}
              enrollments={bundle.enrollments}
              canManageTreasury={canManageTreasury}
              onReload={loadAll}
            />
          )}
          {subTab === "vclassroom" && !isTreasuryOnly && (
            <VirtualClassroomGradingTab
              courses={bundle.courses}
              units={bundle.units}
              lessons={bundle.lessons}
              submissions={bundle.submissions}
              onReload={loadAll}
            />
          )}
          {subTab === "vtracking" && !isTreasuryOnly && (
            <VirtualTrackingTab
              enrollments={bundle.enrollments}
              courses={bundle.courses}
              certificates={bundle.certificates}
            />
          )}
          {subTab === "vcertificates" && !isTreasuryOnly && (
            <VirtualCertificatesTab
              enrollments={bundle.enrollments}
              certificates={bundle.certificates}
              onReload={loadAll}
            />
          )}
        </>
      )}
    </div>
  );
}
