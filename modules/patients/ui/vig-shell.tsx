"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { calculateAge, type PatientRecord, type PatientSummary } from "../domain/patient";
import { PatientForm } from "./patient-form";
import { moduleLabels, PatientWorkspace } from "./patient-workspace";

const modules = moduleLabels;

type ClinicalUser = {
  id: string;
  email: string;
  displayName: string;
};

function initials(patient: PatientSummary) {
  return `${patient.firstNames.charAt(0)}${patient.lastNames.charAt(0)}`.toUpperCase();
}

function LoginScreen({
  onAuthenticated,
}: {
  onAuthenticated: (user: ClinicalUser) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json()) as {
        user?: ClinicalUser;
        error?: string;
      };
      if (!response.ok || !payload.user) {
        throw new Error(payload.error || "No se pudo iniciar sesión.");
      }
      onAuthenticated(payload.user);
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "No se pudo iniciar sesión.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <div className="brand-mark">VIG</div>
          <div>
            <strong>VIG Clínico</strong>
            <span>Valoración geriátrica para fisioterapia</span>
          </div>
        </div>
        <div className="login-copy">
          <p className="eyebrow">Acceso profesional</p>
          <h1>Expediente clínico seguro</h1>
          <p>
            Ingresa con tus credenciales profesionales para acceder de forma
            segura a tus pacientes y valoraciones clínicas.
          </p>
        </div>
        <form className="login-form" onSubmit={submit}>
          {error && <div className="form-error-banner">{error}</div>}
          <label>
            <span>Correo electrónico</span>
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="profesional@correo.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            <span>Contraseña</span>
            <input
              autoComplete="current-password"
              minLength={6}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
          <button
            className="primary-button login-submit"
            disabled={submitting}
            type="submit"
          >
            {submitting ? "Verificando…" : "Iniciar sesión"}
          </button>
        </form>
        <div className="login-security">
          <span aria-hidden="true">✓</span>
          Los expedientes solamente son visibles para el profesional autenticado.
        </div>
      </section>
    </main>
  );
}

export function VigShell() {
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<ClinicalUser | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null);
  const [selectedModule, setSelectedModule] = useState(0);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/patients");
      const payload = (await response.json()) as {
        patients?: PatientSummary[];
        error?: string;
      };
      if (!response.ok || !payload.patients) {
        throw new Error(payload.error || "No se pudo cargar la lista.");
      }
      setPatients(payload.patients);
    } catch (loadError) {
      setToast(
        loadError instanceof Error
          ? loadError.message
          : "No se pudo cargar la lista de pacientes.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/session")
      .then(async (response) => {
        const payload = (await response.json()) as {
          user?: ClinicalUser | null;
        };
        if (!response.ok || !payload.user) return null;
        return payload.user;
      })
      .then(async (sessionUser) => {
        if (!mounted || !sessionUser) return;
        setUser(sessionUser);
        await loadPatients();
      })
      .finally(() => {
        if (mounted) {
          setAuthLoading(false);
          setLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [loadPatients]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4300);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredPatients = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    if (!normalized) return patients;
    return patients.filter((patient) =>
      `${patient.firstNames} ${patient.lastNames} ${patient.nationalId} ${patient.patientCode}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [patients, search]);

  function registerPatient(patient: PatientSummary) {
    setPatients((current) => [patient, ...current]);
    setToast(`${patient.firstNames} ${patient.lastNames} fue registrado correctamente.`);
  }

  async function openPatient(patient: PatientSummary, moduleIndex = 0) {
    setSelectedModule(moduleIndex);
    setToast("Abriendo expediente clínico…");
    try {
      const response = await fetch(`/api/patients/${patient.id}`);
      const payload = (await response.json()) as { patient?: PatientRecord; error?: string };
      if (!response.ok || !payload.patient) throw new Error(payload.error || "No se pudo abrir.");
      setSelectedPatient(payload.patient);
      setToast("");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "No se pudo abrir el expediente.");
    }
  }

  function openSidebarModule(index: number) {
    if (selectedPatient) {
      setSelectedModule(index);
      return;
    }
    const patient = patients[0];
    if (!patient) {
      setToast("Primero registra un paciente para usar los módulos clínicos.");
      return;
    }
    void openPatient(patient, index);
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setPatients([]);
    setSelectedPatient(null);
    setFormOpen(false);
  }

  if (authLoading) {
    return (
      <main className="login-page">
        <div className="auth-loading" role="status">
          <div className="brand-mark">VIG</div>
          <span>Preparando expediente clínico…</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
          void loadPatients();
        }}
      />
    );
  }

  return (
    <>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">VIG</div>
            <div className="brand-copy">
              <strong>VIG Clínico</strong>
              <span>Geriatría funcional</span>
            </div>
          </div>

          <div className="nav-eyebrow">Módulos de valoración</div>
          <nav className="nav-list" aria-label="Módulos clínicos">
            {modules.map((module, index) => (
              <button className={`nav-item ${selectedPatient && selectedModule === index ? "active" : ""}`} key={module} onClick={() => openSidebarModule(index)} type="button">
                <span className="nav-num">{String(index + 1).padStart(2, "0")}</span>
                <span className="nav-label">{module}</span>
                <span className="nav-state" aria-hidden="true" />
              </button>
            ))}
          </nav>

          <div className="sidebar-footer">
            <div className="professional">
              <div className="avatar">FT</div>
              <div className="professional-copy">
                <strong>{user.displayName}</strong>
                <span>{user.email}</span>
              </div>
            </div>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <div className="breadcrumbs">
              <span>VIG Clínico</span>
              <span aria-hidden="true">/</span>
              <strong>Panel de pacientes</strong>
            </div>
            <div className="top-actions">
              <div className="sync-badge">
                <span className="sync-dot" />
                Sesión clínica segura
              </div>
              <button
                className="secondary-button"
                onClick={() => void signOut()}
                type="button"
              >
                Cerrar sesión
              </button>
            </div>
          </header>

          <div className="content">
            <section className="hero-row">
              <div>
                <p className="eyebrow">Valoración Integral Geriátrica</p>
                <h1>Panel clínico</h1>
                <p>
                  Centraliza la historia clínica y construye, módulo a módulo, un perfil
                  funcional útil para la toma de decisiones fisioterapéuticas.
                </p>
              </div>
              <button className="primary-button" onClick={() => setFormOpen(true)} type="button">
                <span aria-hidden="true">＋</span> Registrar paciente
              </button>
            </section>

            <section className="stats" aria-label="Resumen clínico">
              <article className="stat-card">
                <div>
                  <small>Pacientes registrados</small>
                  <strong>{patients.length}</strong>
                  <p>Historias clínicas activas</p>
                </div>
                <div className="stat-symbol">HC</div>
              </article>
              <article className="stat-card">
                <div>
                  <small>Valoraciones completas</small>
                  <strong>0</strong>
                  <p>Listas para informe final</p>
                </div>
                <div className="stat-symbol">10</div>
              </article>
              <article className="stat-card">
                <div>
                  <small>Requieren seguimiento</small>
                  <strong>0</strong>
                  <p>Alertas clínicas pendientes</p>
                </div>
                <div className="stat-symbol">!</div>
              </article>
              <article className="stat-card">
                <div>
                  <small>Avance del sistema</small>
                  <strong>100%</strong>
                  <p>10 módulos conectados al expediente</p>
                </div>
                <div className="stat-symbol">V2</div>
              </article>
            </section>

            <section className="workspace-grid">
              <article className="panel">
                {loading && <div className="loading-line" />}
                <div className="panel-header">
                  <div>
                    <h2>Pacientes recientes</h2>
                    <p>Historias clínicas registradas en la plataforma.</p>
                  </div>
                  <div className="search-wrap">
                    <span className="search-icon" aria-hidden="true" />
                    <input
                      aria-label="Buscar paciente"
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Buscar por nombre o ID"
                      value={search}
                    />
                  </div>
                </div>

                {!loading && patients.length === 0 ? (
                  <div className="empty-state">
                    <div>
                      <div className="empty-icon">HC</div>
                      <h3>Comienza con una historia clínica</h3>
                      <p>
                        Registra los datos demográficos, antecedentes, consulta, caídas y
                        constantes vitales del primer paciente.
                      </p>
                      <button className="secondary-button" onClick={() => setFormOpen(true)} type="button">
                        Crear primer registro
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table className="patient-table">
                      <thead>
                        <tr>
                          <th>Paciente</th>
                          <th>Edad</th>
                          <th>Sexo</th>
                          <th>Motivo principal</th>
                          <th>Estado</th>
                          <th>Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPatients.map((patient) => (
                          <tr key={patient.id}>
                            <td>
                              <div className="patient-name">
                                <span className="patient-initials">{initials(patient)}</span>
                                <span>
                                  <strong>{patient.firstNames} {patient.lastNames}</strong>
                                  <span>{patient.patientCode} · {patient.nationalId}</span>
                                </span>
                              </div>
                            </td>
                            <td>{calculateAge(patient.birthDate) ?? "—"} años</td>
                            <td>{patient.sexAtBirth}</td>
                            <td>{patient.reasonForConsult || "Sin registrar"}</td>
                            <td><span className="status-pill">H.C. creada</span></td>
                            <td><button className="table-action" onClick={() => void openPatient(patient)} type="button">Abrir expediente</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>

              <div className="side-stack">
                <article className="panel progress-panel">
                  <h3>Ruta de valoración</h3>
                  <p>Progreso técnico del expediente clínico integral.</p>
                  <div className="progress-ring-row">
                    <div className="progress-ring">
                      <div className="progress-copy">
                        <strong>1/10</strong>
                        <span>Módulos</span>
                      </div>
                    </div>
                    <div className="progress-detail">
                      <strong>Historia clínica operativa</strong>
                      <span>La estructura ya admite los cálculos y escalas siguientes.</span>
                    </div>
                  </div>
                  <div className="module-mini-list">
                    <div className="module-mini"><span>01</span> Registro integral <strong>Disponible</strong></div>
                    <div className="module-mini"><span>02</span> Escalas geriátricas</div>
                    <div className="module-mini"><span>03</span> Nutrición y metabolismo</div>
                    <div className="module-mini"><span>10</span> Informe clínico PDF</div>
                  </div>
                </article>

                <article className="clinical-note">
                  <small>Seguridad clínica</small>
                  <h3>Apoyo a la decisión, no sustitución</h3>
                  <p>
                    Las validaciones detectan datos improbables y omisiones. El criterio
                    profesional sigue siendo responsable de confirmar, interpretar y actuar.
                  </p>
                </article>
              </div>
            </section>
          </div>
        </main>
      </div>

      <PatientForm
        onClose={() => setFormOpen(false)}
        onCreated={registerPatient}
        open={formOpen}
      />
      {selectedPatient && (
        <PatientWorkspace
          initialModule={selectedModule}
          key={`${selectedPatient.id}-${selectedModule}`}
          onClose={() => setSelectedPatient(null)}
          onDeleted={(id) => {
            setPatients((current) => current.filter((patient) => patient.id !== id));
            setSelectedPatient(null);
          }}
          onPatientChange={setSelectedPatient}
          onToast={setToast}
          patient={selectedPatient}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

