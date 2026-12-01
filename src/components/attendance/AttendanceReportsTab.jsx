import { useMemo, useState } from "react";
import {
  buildSectionAttendanceReport,
  buildStudentAttendanceReport,
  buildTeacherAttendanceReport,
} from "../../services/attendanceService";

function downloadCsv(filename, headers, rows) {
  const escape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AttendanceReportsTab({
  sessions,
  records,
  sections,
}) {
  const [reportType, setReportType] = useState("student");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      const matchSection =
        sectionFilter === "all" || s.section_id === sectionFilter;
      const matchFrom = !dateFrom || s.session_date >= dateFrom;
      const matchTo = !dateTo || s.session_date <= dateTo;
      return matchSection && matchFrom && matchTo;
    });
  }, [sessions, sectionFilter, dateFrom, dateTo]);

  const filteredSessionIds = useMemo(
    () => new Set(filteredSessions.map((s) => s.id)),
    [filteredSessions]
  );

  const filteredRecords = useMemo(() => {
    return records.filter((r) => filteredSessionIds.has(r.attendance_session_id));
  }, [records, filteredSessionIds]);

  const studentRows = useMemo(
    () => buildStudentAttendanceReport(filteredRecords),
    [filteredRecords]
  );
  const teacherRows = useMemo(
    () => buildTeacherAttendanceReport(filteredSessions),
    [filteredSessions]
  );
  const sectionRows = useMemo(
    () => buildSectionAttendanceReport(filteredSessions, filteredRecords),
    [filteredSessions, filteredRecords]
  );

  function handleExportCsv() {
    if (reportType === "student") {
      downloadCsv(
        "reporte_asistencia_estudiantes.csv",
        [
          "Código",
          "Estudiante",
          "Sesiones",
          "Presentes",
          "Tardanzas",
          "Minutos tardanza",
          "Faltas",
          "Justificadas",
          "% Asistencia",
        ],
        studentRows.map((r) => [
          r.student_code,
          r.full_name,
          r.total,
          r.presentes,
          r.tardanzas,
          r.totalLateMinutes,
          r.faltas,
          r.justificadas,
          `${r.attendancePercent}%`,
        ])
      );
    } else if (reportType === "teacher") {
      downloadCsv(
        "reporte_asistencia_docentes.csv",
        [
          "Código",
          "Docente",
          "Sesiones",
          "Presentes",
          "Tardanzas",
          "Minutos tardanza",
          "Faltas",
          "Justificadas",
          "Reemplazos",
          "% Cumplimiento",
        ],
        teacherRows.map((r) => [
          r.teacher_code,
          r.full_name,
          r.total,
          r.presentes,
          r.tardanzas,
          r.totalLateMinutes,
          r.faltas,
          r.justificadas,
          r.reemplazos,
          `${r.compliancePercent}%`,
        ])
      );
    } else {
      downloadCsv(
        "reporte_asistencia_secciones.csv",
        [
          "Código",
          "Sección",
          "Turno",
          "Sesiones",
          "Registros",
          "Presentes",
          "Tardanzas",
          "Faltas",
          "Justificadas",
          "% Asistencia",
        ],
        sectionRows.map((r) => [
          r.section_code,
          r.section_name,
          r.shift,
          r.sessionsCount,
          r.totalMarks,
          r.presentes,
          r.tardanzas,
          r.faltas,
          r.justificadas,
          `${r.attendancePercent}%`,
        ])
      );
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Reportes de asistencia</h3>
          <p className="subtitle">
            Consolidado por estudiante, docente y sección con exportación a CSV.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary btn-compact"
          onClick={handleExportCsv}
        >
          Exportar CSV
        </button>
      </div>

      <div className="toolbar">
        <div className="toolbar-filters">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
          >
            <option value="student">Reporte por estudiante</option>
            <option value="teacher">Reporte por docente</option>
            <option value="section">Reporte por sección</option>
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
          >
            <option value="all">Todas las secciones</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Desde"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <input
            type="date"
            aria-label="Hasta"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
      </div>

      {reportType === "student" && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Estudiante</th>
                <th>Sesiones</th>
                <th>Presentes</th>
                <th>Tardanzas</th>
                <th>Faltas</th>
                <th>Justificadas</th>
                <th>% Asistencia</th>
              </tr>
            </thead>
            <tbody>
              {studentRows.map((row) => (
                <tr key={row.student_id}>
                  <td>
                    <strong>{row.full_name}</strong>
                    <div className="cell-sub">
                      <code>{row.student_code}</code>
                    </div>
                  </td>
                  <td>{row.total}</td>
                  <td>{row.presentes}</td>
                  <td>
                    {row.tardanzas}
                    {row.totalLateMinutes > 0
                      ? ` (${row.totalLateMinutes} min)`
                      : ""}
                  </td>
                  <td>{row.faltas}</td>
                  <td>{row.justificadas}</td>
                  <td>
                    <span
                      className={`badge ${
                        row.attendancePercent >= 80
                          ? "badge-active"
                          : "badge-suspended"
                      }`}
                    >
                      {row.attendancePercent}%
                    </span>
                  </td>
                </tr>
              ))}
              {studentRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    Sin registros de asistencia de estudiantes para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {reportType === "teacher" && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Docente</th>
                <th>Sesiones</th>
                <th>Presentes</th>
                <th>Tardanzas</th>
                <th>Faltas</th>
                <th>Justificadas / Reemplazo</th>
                <th>% Cumplimiento</th>
              </tr>
            </thead>
            <tbody>
              {teacherRows.map((row) => (
                <tr key={row.teacher_id}>
                  <td>
                    <strong>{row.full_name}</strong>
                    <div className="cell-sub">
                      <code>{row.teacher_code}</code>
                    </div>
                  </td>
                  <td>{row.total}</td>
                  <td>{row.presentes}</td>
                  <td>
                    {row.tardanzas}
                    {row.totalLateMinutes > 0
                      ? ` (${row.totalLateMinutes} min)`
                      : ""}
                  </td>
                  <td>{row.faltas}</td>
                  <td>
                    {row.justificadas} / {row.reemplazos}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        row.compliancePercent >= 85
                          ? "badge-active"
                          : "badge-current"
                      }`}
                    >
                      {row.compliancePercent}%
                    </span>
                  </td>
                </tr>
              ))}
              {teacherRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    Sin sesiones de docentes para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {reportType === "section" && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sección</th>
                <th>Sesiones dictadas</th>
                <th>Marcas totales</th>
                <th>Presentes</th>
                <th>Tardanzas</th>
                <th>Faltas</th>
                <th>Justificadas</th>
                <th>% Asistencia</th>
              </tr>
            </thead>
            <tbody>
              {sectionRows.map((row) => (
                <tr key={row.section_id}>
                  <td>
                    <strong>{row.section_name}</strong>
                    <div className="cell-sub">
                      <code>{row.section_code}</code> · Turno {row.shift}
                    </div>
                  </td>
                  <td>{row.sessionsCount}</td>
                  <td>{row.totalMarks}</td>
                  <td>{row.presentes}</td>
                  <td>{row.tardanzas}</td>
                  <td>{row.faltas}</td>
                  <td>{row.justificadas}</td>
                  <td>
                    <span
                      className={`badge ${
                        row.attendancePercent >= 80
                          ? "badge-active"
                          : "badge-suspended"
                      }`}
                    >
                      {row.attendancePercent}%
                    </span>
                  </td>
                </tr>
              ))}
              {sectionRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-cell">
                    Sin sesiones por sección para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
