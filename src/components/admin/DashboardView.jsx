import { useEffect, useState } from "react";
import { fetchDashboardOverview } from "../../services/adminService";

const STATUS_LABELS = {
  active: "Activo",
  planned: "Planeado",
  closed: "Cerrado",
  inactive: "Inactivo",
  suspended: "Suspendido",
};

export default function DashboardView({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const overview = await fetchDashboardOverview();
      setData(overview);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return <div className="panel-state">Cargando indicadores generales...</div>;
  }

  if (error) {
    return (
      <div className="alert alert-error">
        {error}{" "}
        <button type="button" className="btn-link" onClick={loadDashboard}>
          Reintentar
        </button>
      </div>
    );
  }

  const { metrics, currentPeriod, usersByRole, campusSummary, recentUsers } = data;

  return (
    <div className="admin-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">Usuarios registrados</span>
          <strong className="kpi-value">{metrics.totalUsers}</strong>
          <span className="kpi-meta">
            {metrics.activeUsers} activos · {metrics.totalStudents} estudiantes
          </span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Sedes operativas</span>
          <strong className="kpi-value">
            {metrics.activeCampuses}/{metrics.totalCampuses}
          </strong>
          <span className="kpi-meta">Campus registrados en el sistema</span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Aulas y capacidad</span>
          <strong className="kpi-value">{metrics.activeClassrooms}</strong>
          <span className="kpi-meta">
            Aforo total de {metrics.totalCapacity} cupos
          </span>
        </article>

        <article className="kpi-card">
          <span className="kpi-label">Periodo académico actual</span>
          <strong className="kpi-value kpi-value-sm">
            {currentPeriod ? currentPeriod.code : "Sin definir"}
          </strong>
          <span className="kpi-meta">
            {currentPeriod
              ? `${currentPeriod.start_date} → ${currentPeriod.end_date}`
              : "Configura un periodo vigente"}
          </span>
        </article>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Distribución por rol</h3>
              <p className="subtitle">
                {metrics.totalRoles} roles configurados en el sistema
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={() => onNavigate("roles")}
            >
              Ver roles
            </button>
          </div>
          <div className="breakdown-list">
            {usersByRole.map((role) => (
              <div key={role.code} className="breakdown-row">
                <div>
                  <strong>{role.name}</strong>
                  <span className="muted-inline"> ({role.code})</span>
                </div>
                <span className="pill">{role.count}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h3>Capacidad por sede</h3>
              <p className="subtitle">Aulas y cupos disponibles por campus</p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={() => onNavigate("campuses")}
            >
              Gestionar sedes
            </button>
          </div>
          <div className="breakdown-list">
            {campusSummary.map((campus) => (
              <div key={campus.id} className="breakdown-row">
                <div>
                  <strong>{campus.name}</strong>
                  <span className="muted-inline"> · {campus.city}</span>
                </div>
                <span className="pill">
                  {campus.classroomCount} aulas · {campus.totalCapacity} cupos
                </span>
              </div>
            ))}
            {campusSummary.length === 0 && (
              <p className="subtitle">Aún no hay sedes registradas.</p>
            )}
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h3>Últimos usuarios registrados</h3>
            <p className="subtitle">
              Cuentas recientes sincronizadas con Supabase Auth
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary btn-compact"
            onClick={() => onNavigate("users")}
          >
            Ir a usuarios
          </button>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {recentUsers.map((user) => (
                <tr key={user.id}>
                  <td>{user.full_name || "Sin nombre"}</td>
                  <td>{user.email}</td>
                  <td>
                    <code>{user.role_code}</code>
                  </td>
                  <td>
                    <span className={`badge badge-${user.status}`}>
                      {STATUS_LABELS[user.status] || user.status}
                    </span>
                  </td>
                </tr>
              ))}
              {recentUsers.length === 0 && (
                <tr>
                  <td colSpan={4} className="empty-cell">
                    No hay usuarios registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
