import { signOut } from "../../services/authService";

export const ADMIN_NAV_GROUPS = [
  {
    moduleLabel: "Módulo 1 · Administración general",
    adminOnly: true,
    items: [
      {
        id: "dashboard",
        label: "Dashboard general",
        description: "Indicadores clave, estado institucional y accesos rápidos.",
      },
      {
        id: "users",
        label: "Gestión de usuarios",
        description: "Directorio, asignación de roles, sedes y estado de cuentas.",
      },
      {
        id: "roles",
        label: "Roles y permisos",
        description: "Definición de perfiles de acceso y matriz de permisos.",
      },
      {
        id: "periods",
        label: "Periodos académicos",
        description: "Calendarios lectivos, fechas de inscripción y periodo vigente.",
      },
      {
        id: "campuses",
        label: "Gestión de sedes",
        description: "Campus físicos, ubicaciones, responsables y disponibilidad.",
      },
      {
        id: "classrooms",
        label: "Gestión de aulas",
        description: "Salones, laboratorios, aforo y equipamiento por sede.",
      },
      {
        id: "settings",
        label: "Parámetros del sistema",
        description: "Reglas académicas, admisiones y configuración global.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 2 · Gestión de estudiantes",
    adminOnly: false,
    items: [
      {
        id: "students",
        label: "Estudiantes y fichas",
        description:
          "Registro, datos personales, apoderados, historial académico, matrículas y estado.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 3 · Gestión de docentes",
    adminOnly: false,
    items: [
      {
        id: "teachers",
        label: "Profesores y carga",
        description:
          "Registro de profesores, especialidad, asignaturas, cursos, horarios, carga horaria y clases dictadas.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 4 · Gestión académica",
    adminOnly: false,
    items: [
      {
        id: "academic",
        label: "Núcleo académico",
        description:
          "Áreas, cursos, ciclos académicos, secciones, turnos, modalidades y programación de clases.",
      },
    ],
  },
];

export default function AdminLayout({
  activeTab,
  onSelectTab,
  context,
  children,
}) {
  const { profile, isAdmin } = context;

  const visibleGroups = ADMIN_NAV_GROUPS.filter(
    (group) => !group.adminOnly || isAdmin
  );
  const allVisibleItems = visibleGroups.flatMap((g) => g.items);
  const activeGroup =
    visibleGroups.find((g) => g.items.some((i) => i.id === activeTab)) ||
    visibleGroups[0];
  const activeItem =
    allVisibleItems.find((item) => item.id === activeTab) || allVisibleItems[0];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="eyebrow">Academia Vercel</span>
          <h2>Panel Académico</h2>
          <p>Gestión institucional</p>
        </div>

        <nav className="admin-nav" aria-label="Navegación principal">
          {visibleGroups.map((group) => (
            <div key={group.moduleLabel} className="admin-nav-group">
              <span className="admin-nav-heading">{group.moduleLabel}</span>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`admin-nav-btn ${
                    activeTab === item.id ? "is-active" : ""
                  }`}
                  onClick={() => onSelectTab(item.id)}
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="admin-user-box">
          <div className="admin-user-meta">
            <strong>{profile.full_name || profile.email}</strong>
            <span>{profile.roles?.name || profile.role_code}</span>
          </div>
          <button
            type="button"
            className="btn-secondary btn-compact"
            onClick={signOut}
          >
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="eyebrow">{activeGroup?.moduleLabel}</span>
            <h1>{activeItem?.label}</h1>
            <p className="subtitle">{activeItem?.description}</p>
          </div>
        </header>

        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
