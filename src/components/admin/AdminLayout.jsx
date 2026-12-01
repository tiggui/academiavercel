import { signOut } from "../../services/authService";

export const ADMIN_NAV_ITEMS = [
  {
    id: "dashboard",
    label: "Dashboard general",
    shortLabel: "Dashboard",
    description: "Indicadores clave, estado institucional y accesos rápidos.",
  },
  {
    id: "users",
    label: "Gestión de usuarios",
    shortLabel: "Usuarios",
    description: "Directorio, asignación de roles, sedes y estado de cuentas.",
  },
  {
    id: "roles",
    label: "Roles y permisos",
    shortLabel: "Roles",
    description: "Definición de perfiles de acceso y matriz de permisos.",
  },
  {
    id: "periods",
    label: "Periodos académicos",
    shortLabel: "Periodos",
    description: "Calendarios lectivos, fechas de inscripción y periodo vigente.",
  },
  {
    id: "campuses",
    label: "Gestión de sedes",
    shortLabel: "Sedes",
    description: "Campus físicos, ubicaciones, responsables y disponibilidad.",
  },
  {
    id: "classrooms",
    label: "Gestión de aulas",
    shortLabel: "Aulas",
    description: "Salones, laboratorios, aforo y equipamiento por sede.",
  },
  {
    id: "settings",
    label: "Parámetros del sistema",
    shortLabel: "Parámetros",
    description: "Reglas académicas, admisiones y configuración global.",
  },
];

export default function AdminLayout({
  activeTab,
  onSelectTab,
  context,
  children,
}) {
  const activeItem =
    ADMIN_NAV_ITEMS.find((item) => item.id === activeTab) || ADMIN_NAV_ITEMS[0];
  const { profile } = context;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <span className="eyebrow">Academia Vercel</span>
          <h2>Módulo 1</h2>
          <p>Administración general</p>
        </div>

        <nav className="admin-nav" aria-label="Navegación de administración">
          {ADMIN_NAV_ITEMS.map((item) => (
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
            <span className="eyebrow">Módulo 1 · Administración general</span>
            <h1>{activeItem.label}</h1>
            <p className="subtitle">{activeItem.description}</p>
          </div>
        </header>

        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
