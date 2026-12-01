import { useCallback, useEffect, useState } from "react";
import {
  fetchAcademicPeriods,
  fetchCampuses,
  fetchClassrooms,
} from "../../services/adminService";
import { fetchAcademicBundle } from "../../services/academicService";
import { fetchTeachersDirectory } from "../../services/teacherManagementService";
import AreasCoursesTab from "./AreasCoursesTab";
import CyclesSectionsTab from "./CyclesSectionsTab";
import ClassSchedulingTab from "./ClassSchedulingTab";

export default function AcademicModuleView() {
  const [activeSubTab, setActiveSubTab] = useState("areas");
  const [bundle, setBundle] = useState({
    areas: [],
    courses: [],
    cycles: [],
    sections: [],
    schedules: [],
  });
  const [periods, setPeriods] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [
        academicData,
        periodsData,
        campusesData,
        classroomsData,
        teachersData,
      ] = await Promise.all([
        fetchAcademicBundle(),
        fetchAcademicPeriods(),
        fetchCampuses(),
        fetchClassrooms(),
        fetchTeachersDirectory(),
      ]);
      setBundle(academicData);
      setPeriods(periodsData);
      setCampuses(campusesData);
      setClassrooms(classroomsData);
      setTeachers(teachersData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeCycle =
    bundle.cycles.find((c) => c.status === "en_curso") || bundle.cycles[0];

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Áreas y cursos</span>
          <strong className="kpi-value">
            {bundle.areas.length} / {bundle.courses.length}
          </strong>
          <span className="kpi-meta">Áreas curriculares y asignaturas</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Ciclo académico activo</span>
          <strong className="kpi-value kpi-value-sm">
            {activeCycle ? activeCycle.name : "Sin ciclo"}
          </strong>
          <span className="kpi-meta">
            {bundle.cycles.length} ciclos configurados
          </span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Secciones abiertas</span>
          <strong className="kpi-value">{bundle.sections.length}</strong>
          <span className="kpi-meta">Turnos mañana, tarde y noche</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Clases programadas</span>
          <strong className="kpi-value">{bundle.schedules.length}</strong>
          <span className="kpi-meta">Presencial y virtual</span>
        </article>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="subtabs" role="tablist">
        <button
          type="button"
          className={`subtab-btn ${activeSubTab === "areas" ? "is-active" : ""}`}
          onClick={() => setActiveSubTab("areas")}
        >
          Áreas y cursos ({bundle.courses.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${
            activeSubTab === "cycles" ? "is-active" : ""
          }`}
          onClick={() => setActiveSubTab("cycles")}
        >
          Ciclos, secciones, turnos y modalidades ({bundle.sections.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${
            activeSubTab === "schedule" ? "is-active" : ""
          }`}
          onClick={() => setActiveSubTab("schedule")}
        >
          Programación de clases ({bundle.schedules.length})
        </button>
      </div>

      {loading ? (
        <div className="panel panel-state">Cargando núcleo académico...</div>
      ) : (
        <>
          {activeSubTab === "areas" && (
            <AreasCoursesTab
              areas={bundle.areas}
              courses={bundle.courses}
              onReload={loadAll}
            />
          )}
          {activeSubTab === "cycles" && (
            <CyclesSectionsTab
              cycles={bundle.cycles}
              sections={bundle.sections}
              periods={periods}
              campuses={campuses}
              classrooms={classrooms}
              onReload={loadAll}
            />
          )}
          {activeSubTab === "schedule" && (
            <ClassSchedulingTab
              sections={bundle.sections}
              courses={bundle.courses}
              teachers={teachers}
              classrooms={classrooms}
              schedules={bundle.schedules}
              onReload={loadAll}
            />
          )}
        </>
      )}
    </div>
  );
}
