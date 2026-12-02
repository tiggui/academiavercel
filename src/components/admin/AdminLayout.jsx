import { signOut } from "../../services/authService";
import ThemeToggleButton from "../ThemeToggleButton";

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
  {
    moduleLabel: "Módulo 5 · Matrículas",
    adminOnly: false,
    items: [
      {
        id: "enrollments",
        label: "Matrículas e historial",
        description:
          "Inscripción en ciclos, modalidad, asignación de sección, código MAT e historial de cambios.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 6 · Horarios y asistencia",
    adminOnly: false,
    items: [
      {
        id: "attendance",
        label: "Horarios, aulas y asistencia",
        description:
          "Programación de clases, asignación de aulas, asistencia, tardanzas, justificaciones y reportes.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 7 · Aula virtual (LMS)",
    adminOnly: false,
    items: [
      {
        id: "lms",
        label: "Aula virtual y evaluaciones",
        description:
          "Publicación de PDFs, presentaciones, videos, tareas, cuestionarios, exámenes, entregas y calificaciones.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 8 · Clases virtuales",
    adminOnly: false,
    items: [
      {
        id: "virtual",
        label: "Sesiones Meet y Zoom",
        description:
          "Creación y programación de videoconferencias, enlaces, materiales por sesión e historial.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 9 · Banco de preguntas y exámenes",
    adminOnly: false,
    items: [
      {
        id: "exams",
        label: "Simulacros y banco",
        description:
          "Banco de preguntas por asignatura/tema/dificultad, simulacros cronometrados, historial y ranking.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 10 · Calificaciones y rendimiento",
    adminOnly: false,
    items: [
      {
        id: "performance",
        label: "Notas y analítica",
        description:
          "Notas de prácticas y exámenes, promedios, ranking por sección, evolución y temas débiles.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 11 · Caja y pagos",
    adminOnly: false,
    treasuryAccess: true,
    items: [
      {
        id: "treasury",
        label: "Caja, cobros y becas",
        description:
          "Matrículas, pensiones, pagos parciales, deudas, descuentos/becas, operaciones e ingresos.",
      },
    ],
  },
  {
    moduleLabel: "Módulo 12 · Reportes y estadísticas",
    adminOnly: true,
    items: [
      {
        id: "reports",
        label: "Reportes de dirección",
        description:
          "Matriculados, docentes, ingresos por periodo, deudas, asistencia, simulacros y comparación entre ciclos.",
      },
    ],
  },
  {
    moduleLabel: "Plataforma de Cursos Virtuales",
    adminOnly: false,
    treasuryAccess: true,
    items: [
      {
        id: "vcatalog",
        label: "Catálogo virtual",
        treasuryAllowed: true,
        description:
          "Publicar y explorar cursos virtuales disponibles para inscripción.",
      },
      {
        id: "vcourses",
        label: "Gestión de cursos virtuales",
        description:
          "Crear cursos virtuales, organizar unidades y cargar lecciones.",
      },
      {
        id: "venrollments",
        label: "Inscripciones virtuales",
        treasuryAllowed: true,
        description:
          "Solicitar, revisar y aprobar inscripciones a cursos virtuales.",
      },
      {
        id: "vpayments",
        label: "Pagos virtuales",
        treasuryAllowed: true,
        description:
          "Verificar comprobantes de pago y habilitar o revocar acceso al aula.",
      },
      {
        id: "vclassroom",
        label: "Aula virtual (Cursos)",
        description:
          "Videos, PDF, lecturas, entrega de tareas y evaluaciones autocalificables.",
      },
      {
        id: "vtracking",
        label: "Seguimiento",
        description:
          "Monitoreo de avance porcentual, lecciones completadas y notas del estudiante.",
      },
      {
        id: "vcertificates",
        label: "Certificados",
        description:
          "Emisión de certificados verificables de aprobación por curso virtual.",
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
  const { profile, isAdmin, isStudentManager, isTreasuryManager } = context;

  const visibleGroups = ADMIN_NAV_GROUPS.filter((group) => {
    if (group.adminOnly) return isAdmin;
    if (group.treasuryAccess && isTreasuryManager && !isStudentManager) {
      return true;
    }
    return isStudentManager;
  }).map((group) => {
    if (!isStudentManager && isTreasuryManager && group.treasuryAccess) {
      const hasFiltered = group.items.some((i) => i.treasuryAllowed !== undefined);
      if (hasFiltered) {
        return {
          ...group,
          items: group.items.filter((i) => i.treasuryAllowed),
        };
      }
    }
    return group;
  });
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
          <div className="row-actions">
            <ThemeToggleButton />
          </div>
        </header>

        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
