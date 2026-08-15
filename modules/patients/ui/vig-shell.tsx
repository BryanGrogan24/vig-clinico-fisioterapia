"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  calculateAge,
  moduleKeys,
  type PatientRecord,
  type PatientSummary,
} from "../domain/patient";
import { PatientForm } from "./patient-form";
import { moduleLabels, PatientWorkspace } from "./patient-workspace";

const moduleIcons = ["HC", "ES", "NU", "MB", "HI", "ME", "BE", "FA", "FR", "IF"];

type ClinicalUser = { id: string; email: string; displayName: string };

function initials(patient: PatientSummary) {
  return `${patient.firstNames.charAt(0)}${patient.lastNames.charAt(0)}`.toUpperCase();
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

function shortDate(value: string) {
  if (!value) return "Sin valoración";
  return new Intl.DateTimeFormat("es-EC", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function LoginScreen({ onAuthenticated }: { onAuthenticated: (user: ClinicalUser) => void }) {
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
      const payload = (await response.json()) as { user?: ClinicalUser; error?: string };
      if (!response.ok || !payload.user) throw new Error(payload.error || "No se pudo iniciar sesión.");
      onAuthenticated(payload.user);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand"><div className="brand-mark">VIG</div><div><strong>VIG Clínico</strong><span>Valoración geriátrica para fisioterapia</span></div></div>
        <div className="login-copy"><p className="eyebrow">Acceso profesional</p><h1>Expediente clínico seguro</h1><p>Ingresa con tus credenciales profesionales para acceder de forma segura a tus pacientes y valoraciones clínicas.</p></div>
        <form className="login-form" onSubmit={submit}>
          {error && <div className="form-error-banner">{error}</div>}
          <label><span>Correo electrónico</span><input autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="profesional@correo.com" required type="email" value={email} /></label>
          <label><span>Contraseña</span><input autoComplete="current-password" minLength={6} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
          <button className="primary-button login-submit" disabled={submitting} type="submit">{submitting ? "Verificando…" : "Iniciar sesión"}</button>
        </form>
        <div className="login-security"><span aria-hidden="true">✓</span>Los expedientes solamente son visibles para el profesional autenticado.</div>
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
  const [primarySection, setPrimarySection] = useState<"home" | "patients">("home");

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/patients");
      const payload = (await response.json()) as { patients?: PatientSummary[]; error?: string };
      if (!response.ok || !payload.patients) throw new Error(payload.error || "No se pudo cargar la lista.");
      setPatients(payload.patients);
    } catch (loadError) {
      setToast(loadError instanceof Error ? loadError.message : "No se pudo cargar la lista de pacientes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/session")
      .then(async (response) => {
        const payload = (await response.json()) as { user?: ClinicalUser | null };
        return response.ok && payload.user ? payload.user : null;
      })
      .then(async (sessionUser) => {
        if (!mounted || !sessionUser) return;
        setUser(sessionUser);
        await loadPatients();
      })
      .finally(() => {
        if (mounted) { setAuthLoading(false); setLoading(false); }
      });
    return () => { mounted = false; };
  }, [loadPatients]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4300);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredPatients = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    if (!normalized) return patients;
    return patients.filter((patient) => `${patient.firstNames} ${patient.lastNames} ${patient.nationalId} ${patient.patientCode}`.toLowerCase().includes(normalized));
  }, [patients, search]);

  const dashboard = useMemo(() => {
    const completed = patients.filter((patient) => patient.moduleCount === moduleKeys.length).length;
    const followUp = patients.filter((patient) => patient.risks.length > 0).length;
    const reports = patients.filter((patient) => patient.completedModules.includes("report")).length;
    const average = patients.length ? Math.round(patients.reduce((total, patient) => total + patient.moduleCount, 0) / patients.length) : 0;
    const alerts = ["Riesgo de caída", "Dinapenia", "Riesgo nutricional", "Fragilidad"].map((label) => ({ label, count: patients.filter((patient) => patient.risks.includes(label)).length }));
    return { completed, followUp, reports, average, alerts };
  }, [patients]);

  const referencePatient = patients[0];

  function registerPatient(patient: PatientSummary) {
    setPatients((current) => [{ ...patient, moduleCount: 0, completedModules: [], risks: [], lastAssessmentAt: patient.createdAt }, ...current]);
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
    if (selectedPatient) { setSelectedModule(index); return; }
    if (!patients.length) { setToast("Primero registra un paciente para usar los módulos clínicos."); return; }
    setPrimarySection("patients");
    document.getElementById("patients-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setToast(`Selecciona "Abrir expediente" en el paciente que deseas valorar y luego abre ${moduleLabels[index]}.`);
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null); setPatients([]); setSelectedPatient(null); setFormOpen(false);
  }

  if (authLoading) return <main className="login-page"><div className="auth-loading" role="status"><div className="brand-mark">VIG</div><span>Preparando expediente clínico…</span></div></main>;
  if (!user) return <LoginScreen onAuthenticated={(authenticatedUser) => { setUser(authenticatedUser); void loadPatients(); }} />;

  return (
    <>
      <div className="app-shell modern-shell">
        <aside className="sidebar">
          <div className="brand"><div className="brand-mark">VIG</div><div className="brand-copy"><strong>VIG Clínico</strong><span>Geriatría funcional</span></div></div>
          <nav className="primary-nav" aria-label="Navegación principal">
            <button className={`primary-nav-item ${primarySection === "home" ? "active" : ""}`} onClick={() => { setPrimarySection("home"); window.scrollTo({ top: 0, behavior: "smooth" }); }} type="button"><span>⌂</span> Inicio</button>
            <button className={`primary-nav-item ${primarySection === "patients" ? "active" : ""}`} onClick={() => { setPrimarySection("patients"); document.getElementById("patients-section")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} type="button"><span>♙</span> Pacientes</button>
          </nav>
          <div className="nav-eyebrow">Módulos del expediente</div>
          <nav className="nav-list" aria-label="Módulos clínicos">
            {moduleLabels.map((module, index) => (
              <button className={`nav-item ${selectedPatient && selectedModule === index ? "active" : ""}`} key={module} onClick={() => openSidebarModule(index)} type="button">
                <span className="nav-icon" aria-hidden="true">{moduleIcons[index]}</span><span className="nav-num">{String(index + 1).padStart(2, "0")}</span><span className="nav-label">{module}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-footer"><div className="professional"><div className="avatar">{user.displayName.slice(0, 2).toUpperCase()}</div><div className="professional-copy"><strong>{user.displayName}</strong><span>{user.email}</span></div></div></div>
        </aside>

        <main className="main">
          <header className="topbar">
            <div className="welcome-copy"><strong>{greeting()}, {user.displayName.split(" ")[0]}</strong><span>Resumen de la actividad clínica y funcional.</span></div>
            <div className="top-search search-wrap"><span className="search-icon" aria-hidden="true" /><input aria-label="Buscar paciente" onChange={(event) => setSearch(event.target.value)} placeholder="Buscar paciente por nombre, ID o documento…" value={search} /><kbd>⌘ K</kbd></div>
            <div className="top-actions"><div className="header-profile"><span className="profile-avatar">{user.displayName.slice(0, 2).toUpperCase()}</span><span><strong>{user.displayName}</strong><small>Fisioterapeuta</small></span></div><button className="logout-button" onClick={() => void signOut()} type="button" aria-label="Cerrar sesión">↗</button></div>
          </header>

          <div className="content modern-content">
            <section className="hero-row"><div><p className="eyebrow">Panel clínico</p><h1>Valoración Integral Geriátrica</h1><p>Consulta el estado de tus pacientes y continúa sus expedientes clínicos.</p></div><button className="primary-button" onClick={() => setFormOpen(true)} type="button"><span aria-hidden="true">＋</span> Registrar paciente</button></section>

            <section className="stats" aria-label="Resumen clínico">
              <article className="stat-card"><div className="stat-symbol">PT</div><div><small>Pacientes registrados</small><strong>{patients.length}</strong><p>Historias clínicas activas</p></div></article>
              <article className="stat-card"><div className="stat-symbol">✓</div><div><small>Valoraciones completas</small><strong>{dashboard.completed}</strong><p>Diez módulos guardados</p></div></article>
              <article className="stat-card alert-stat"><div className="stat-symbol">!</div><div><small>Requieren seguimiento</small><strong>{dashboard.followUp}</strong><p>Con alertas clínicas</p></div></article>
              <article className="stat-card"><div className="stat-symbol">PDF</div><div><small>Informes generados</small><strong>{dashboard.reports}</strong><p>Preparados en el expediente</p></div></article>
            </section>

            <section className="dashboard-overview">
              <article className="panel pathway-panel">
                <div className="overview-heading"><div><p className="eyebrow">Seguimiento modular</p><h2>Progreso de valoración</h2></div><span>{referencePatient ? `${referencePatient.firstNames} ${referencePatient.lastNames}` : "Sin pacientes"}</span></div>
                <div className="pathway-content">
                  <div className="large-progress-ring" style={{ "--dashboard-progress": `${(dashboard.average / 10) * 360}deg` } as React.CSSProperties}><div><strong>{dashboard.average}/10</strong><span>Promedio</span></div></div>
                  <div className="clinical-pathway">{moduleKeys.map((key, index) => { const done = referencePatient?.completedModules.includes(key); return <button className={done ? "done" : ""} key={key} onClick={() => referencePatient && void openPatient(referencePatient, index)} type="button"><span>{moduleIcons[index]}</span><b>{String(index + 1).padStart(2, "0")}</b><small>{moduleLabels[index]}</small></button>; })}</div>
                </div>
              </article>
              <article className="panel alerts-panel">
                <div className="overview-heading"><div><p className="eyebrow coral">Atención prioritaria</p><h2>Alertas clínicas</h2></div><span className="alert-total">{dashboard.alerts.reduce((total, item) => total + item.count, 0)}</span></div>
                <div className="alert-list">{dashboard.alerts.map((alert, index) => <div key={alert.label}><span className="alert-icon">{["↘", "◆", "≈", "◇"][index]}</span><span><strong>{alert.label}</strong><small>{alert.count ? "Requiere revisión profesional" : "Sin alertas registradas"}</small></span><b>{alert.count}</b></div>)}</div>
                <p className="decision-note">Las alertas apoyan la decisión clínica y siempre requieren confirmación profesional.</p>
              </article>
            </section>

            <section className="patients-section panel" id="patients-section">
              {loading && <div className="loading-line" />}
              <div className="panel-header"><div><h2>Pacientes recientes</h2><p>Expedientes clínicos registrados en la plataforma.</p></div><div className="search-wrap"><span className="search-icon" aria-hidden="true" /><input aria-label="Buscar paciente" onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre o ID" value={search} /></div></div>
              {!loading && patients.length === 0 ? (
                <div className="empty-state"><div><div className="empty-icon">HC</div><h3>Comienza con una historia clínica</h3><p>Registra los datos demográficos, antecedentes, consulta, caídas y constantes vitales del primer paciente.</p><button className="secondary-button" onClick={() => setFormOpen(true)} type="button">Crear primer registro</button></div></div>
              ) : (
                <div className="table-scroll"><table className="patient-table"><thead><tr><th>Paciente</th><th>Motivo principal</th><th>Última valoración</th><th>Riesgos clínicos</th><th>Progreso</th><th>Acción</th></tr></thead><tbody>{filteredPatients.map((patient) => (
                  <tr key={patient.id}><td><div className="patient-name"><span className="patient-initials">{initials(patient)}</span><span><strong>{patient.firstNames} {patient.lastNames}</strong><span>{patient.patientCode} · {patient.nationalId}</span></span></div></td><td>{patient.reasonForConsult || "Sin registrar"}</td><td><strong className="table-date">{shortDate(patient.lastAssessmentAt)}</strong><small className="table-age">{calculateAge(patient.birthDate) ?? "—"} años · {patient.sexAtBirth}</small></td><td><div className="risk-pills">{patient.risks.length ? patient.risks.slice(0, 2).map((risk) => <span key={risk}>{risk}</span>) : <em>Sin alertas</em>}</div></td><td><div className="patient-progress"><span>{patient.moduleCount * 10}%</span><i><b style={{ width: `${patient.moduleCount * 10}%` }} /></i></div></td><td><button className="table-action" onClick={() => void openPatient(patient)} type="button">Abrir expediente</button></td></tr>
                ))}</tbody></table></div>
              )}
            </section>
          </div>
        </main>
      </div>

      <PatientForm onClose={() => setFormOpen(false)} onCreated={registerPatient} open={formOpen} />
      {selectedPatient && <PatientWorkspace initialModule={selectedModule} key={`${selectedPatient.id}-${selectedModule}`} onClose={() => { setSelectedPatient(null); void loadPatients(); }} onDeleted={(id) => { setPatients((current) => current.filter((patient) => patient.id !== id)); setSelectedPatient(null); }} onPatientChange={setSelectedPatient} onToast={setToast} patient={selectedPatient} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
