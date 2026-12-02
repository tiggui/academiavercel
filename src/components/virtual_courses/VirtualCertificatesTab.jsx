import { useMemo, useState } from "react";
import {
  emitVirtualCertificate,
  revokeVirtualCertificate,
} from "../../services/virtualCoursesService";
import VirtualCertificateModal from "./VirtualCertificateModal";

export default function VirtualCertificatesTab({
  enrollments,
  certificates,
  onReload,
}) {
  const [busyId, setBusyId] = useState("");
  const [notes, setNotes] = useState("");
  const [previewCert, setPreviewCert] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const eligibleEnrollments = useMemo(
    () =>
      enrollments.filter((e) => {
        if (!e.access_granted) return false;
        const alreadyIssued = certificates.some(
          (c) => c.enrollment_id === e.id && c.status === "emitido"
        );
        return !alreadyIssued;
      }),
    [enrollments, certificates]
  );

  async function handleEmit(enrollment) {
    setBusyId(enrollment.id);
    setError("");
    setFeedback("");
    try {
      const cert = await emitVirtualCertificate(enrollment.id, notes);
      setNotes("");
      setFeedback(`Certificado ${cert.certificate_code} emitido correctamente.`);
      await onReload();
      setPreviewCert(cert);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function handleRevoke(cert) {
    setBusyId(cert.id);
    setError("");
    try {
      await revokeVirtualCertificate(cert.id, "Revocado por administración");
      setFeedback(`Certificado ${cert.certificate_code} revocado.`);
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="admin-stack">
      {error && <div className="alert alert-error">{error}</div>}
      {feedback && <div className="alert alert-success">{feedback}</div>}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3>Emitir certificados de aprobación</h3>
            <p className="subtitle">
              Emite diplomas verificables con código único y calificación final
              para estudiantes que completaron o aprobaron el curso.
            </p>
          </div>
        </div>

        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Nota opcional del certificado</span>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Mención honrosa / cohorte 2026"
          />
        </label>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Estudiante</th>
                <th>Curso virtual</th>
                <th>Avance</th>
                <th>Nota</th>
                <th>Elegibilidad</th>
                <th>Emitir</th>
              </tr>
            </thead>
            <tbody>
              {eligibleEnrollments.map((enr) => {
                const course = enr.virtual_courses;
                const meetsProgress =
                  Number(enr.progress_pct || 0) >=
                  Number(course?.min_completion_pct ?? 80);
                const meetsScore =
                  enr.final_score === null ||
                  enr.final_score === undefined ||
                  Number(enr.final_score) >=
                    Number(course?.min_passing_score ?? 11);
                const ready = meetsProgress && meetsScore;

                return (
                  <tr key={enr.id}>
                    <td>
                      <div>{enr.students?.full_name || "Estudiante"}</div>
                      <small className="subtitle">{enr.enrollment_code}</small>
                    </td>
                    <td>{course?.title}</td>
                    <td>{enr.progress_pct || 0}%</td>
                    <td>
                      {enr.final_score !== null && enr.final_score !== undefined
                        ? `${Number(enr.final_score).toFixed(2)} / 20`
                        : "Sin evaluaciones"}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          ready ? "badge-active" : "badge-pending"
                        }`}
                      >
                        {ready ? "Cumple requisitos" : "En progreso"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-primary btn-xs"
                        disabled={busyId === enr.id}
                        onClick={() => handleEmit(enr)}
                      >
                        {busyId === enr.id
                          ? "Emitiendo..."
                          : "Emitir certificado"}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {eligibleEnrollments.length === 0 && (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No hay inscripciones pendientes de certificación.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <h3>Certificados emitidos ({certificates.length})</h3>
        <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Estudiante</th>
                <th>Curso</th>
                <th>Nota / Avance</th>
                <th>Verificación</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {certificates.map((cert) => (
                <tr key={cert.id}>
                  <td>
                    <strong>{cert.certificate_code}</strong>
                  </td>
                  <td>{cert.student_name_snapshot}</td>
                  <td>
                    <div>{cert.course_title_snapshot}</div>
                    <small className="subtitle">
                      {cert.hours_certified} h académicas
                    </small>
                  </td>
                  <td>
                    {Number(cert.final_score).toFixed(2)} / 20 ·{" "}
                    {cert.completion_pct}%
                  </td>
                  <td>
                    <code>{cert.verification_hash}</code>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        cert.status === "emitido"
                          ? "badge-active"
                          : "badge-danger"
                      }`}
                    >
                      {cert.status}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-xs"
                        onClick={() => setPreviewCert(cert)}
                      >
                        Ver / Imprimir
                      </button>
                      {cert.status === "emitido" && (
                        <button
                          type="button"
                          className="btn-danger btn-xs"
                          disabled={busyId === cert.id}
                          onClick={() => handleRevoke(cert)}
                        >
                          Revocar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {certificates.length === 0 && (
                <tr>
                  <td colSpan={7} className="table-empty">
                    Aún no se han emitido certificados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <VirtualCertificateModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
      />
    </div>
  );
}
