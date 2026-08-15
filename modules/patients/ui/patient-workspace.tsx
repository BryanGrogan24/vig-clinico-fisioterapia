"use client";

import { useEffect, useMemo, useState } from "react";
import {
  bmi,
  bmiInterpretation,
  caloricFormula,
  energyBalance,
  friedAssessment,
  gripAssessment,
  hydration,
  metExercise,
  mifflin,
  nutritionEstimate,
} from "@/modules/assessments/domain/clinical-calculations";
import {
  type FunctionalTestValues,
  type InstrumentResponses,
} from "@/modules/assessments/domain/assessment-instruments";
import {
  metActivityCatalog,
  metCatalogReference,
  recommendAssessments,
} from "@/modules/assessments/domain/clinical-guidance";
import { AssessmentPanel } from "@/modules/assessments/ui/assessment-panel";
import {
  calculateAge,
  moduleKeys,
  type ModuleKey,
  type PatientRecord,
} from "../domain/patient";
import {
  createClinicalReportFile,
  type ClinicalReportMode,
} from "./clinical-report-pdf";

export const moduleLabels = [
  "Historia clínica",
  "Escalas geriátricas",
  "Nutrición",
  "Metabolismo",
  "Hidratación",
  "Ejercicio y METs",
  "Balance energético",
  "Fuerza de agarre",
  "Fragilidad",
  "Informe final",
] as const;

type Props = {
  initialModule?: number;
  patient: PatientRecord;
  onClose: () => void;
  onDeleted: (id: string) => void;
  onPatientChange: (patient: PatientRecord) => void;
  onToast: (message: string) => void;
};

const num = (value: string | number | undefined) => Number(value) || 0;

function savedData(patient: PatientRecord, moduleKey: ModuleKey) {
  return patient.modules.find((item) => item.moduleKey === moduleKey)?.data ?? {};
}

function savedString(value: unknown, fallback = "") {
  return typeof value === "string" || typeof value === "number" ? String(value) : fallback;
}

function sentence(value: string) {
  const clean = value.trim().replace(/^•\s*/, "");
  if (!clean) return "";
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = "any",
  suffix,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: string;
  suffix?: string;
}) {
  return (
    <label className="clinical-field">
      <span>{label}</span>
      <div className="input-suffix">
        <input
          max={max}
          min={min}
          onChange={(event) => onChange(event.target.value)}
          step={step}
          type="number"
          value={value}
        />
        {suffix && <small>{suffix}</small>}
      </div>
    </label>
  );
}

function ResultCard({
  title,
  value,
  interpretation,
}: {
  title: string;
  value: string;
  interpretation: string;
}) {
  return (
    <div className="result-card">
      <small>{title}</small>
      <strong>{value}</strong>
      <p>{interpretation}</p>
    </div>
  );
}

export function PatientWorkspace({
  initialModule = 0,
  patient,
  onClose,
  onDeleted,
  onPatientChange,
  onToast,
}: Props) {
  const scaleData = savedData(patient, "scales");
  const gripData = savedData(patient, "grip");
  const metData = savedData(patient, "mets");
  const reportData = savedData(patient, "report");
  const [active, setActive] = useState(initialModule);
  const [saving, setSaving] = useState(false);
  const [condition, setCondition] = useState("estable");
  const [weight, setWeight] = useState(String(patient.vitalSigns.weight || ""));
  const [height, setHeight] = useState(String(patient.vitalSigns.height || ""));
  const [calf, setCalf] = useState("");
  const [activity, setActivity] = useState("1.2");
  const [stress, setStress] = useState("1");
  const [intake, setIntake] = useState("");
  const [output, setOutput] = useState("");
  const [met, setMet] = useState(savedString(metData.met, "3"));
  const [minutes, setMinutes] = useState(savedString(metData.minutes, "30"));
  const [exercise, setExercise] = useState(savedString(metData.exercise, "Caminata terapéutica"));
  const [selectedMetActivity, setSelectedMetActivity] = useState("custom");
  const [consumed, setConsumed] = useState("");
  const [gripValues, setGripValues] = useState<string[]>(() => {
    const stored = Array.isArray(gripData.values) ? gripData.values : [];
    return Array.from({ length: 10 }, (_, index) => savedString(stored[index]));
  });
  const [fried, setFried] = useState([false, false, false, false, false]);
  const [professional, setProfessional] = useState(savedString(reportData.professional));
  const [license, setLicense] = useState(savedString(reportData.license));
  const [reportPreview, setReportPreview] = useState<{
    url: string;
    fileName: string;
    mode: ClinicalReportMode;
  } | null>(null);
  const [instrumentResponses, setInstrumentResponses] = useState<InstrumentResponses>(() =>
    scaleData.responses && typeof scaleData.responses === "object"
      ? scaleData.responses as InstrumentResponses
      : {},
  );
  const [functionalTestValues, setFunctionalTestValues] = useState<FunctionalTestValues>(() =>
    scaleData.testValues && typeof scaleData.testValues === "object"
      ? scaleData.testValues as FunctionalTestValues
      : {},
  );

  const completed = new Set<ModuleKey>(["history", ...patient.modules.map((item) => item.moduleKey)]);
  const age = calculateAge(patient.birthDate) ?? 0;
  const nutrition = nutritionEstimate(
    patient.sexAtBirth,
    num(weight),
    num(height),
    age,
    condition,
  );
  const patientBmi = bmi(num(weight), num(height));
  const metabolism = mifflin(
    patient.sexAtBirth,
    num(weight),
    num(height),
    age,
    num(activity),
    num(stress),
  );
  const fluid = hydration(num(weight), num(intake), num(output));
  const exerciseResult = metExercise(num(met), num(weight), num(minutes));
  const requiredCalories = nutrition.calories;
  const energy = energyBalance(num(consumed), requiredCalories);
  const grip = gripAssessment(patient.sexAtBirth, gripValues.map(num));
  const rightGrip = gripAssessment(patient.sexAtBirth, gripValues.slice(0, 5).map(num));
  const leftGrip = gripAssessment(patient.sexAtBirth, gripValues.slice(5, 10).map(num));
  const frailty = friedAssessment(fried);
  const clinicalSuggestions = useMemo(
    () => recommendAssessments([
      patient.medicalBackground.diagnoses,
      patient.medicalBackground.comorbidities,
      patient.reasonForConsult,
      patient.fallHistory.context,
    ].filter(Boolean).join(" ")),
    [patient],
  );
  const narrativeFindings = patient.modules
    .filter((item) => item.moduleKey !== "history" && item.moduleKey !== "report")
    .map((item) => `${moduleLabels[moduleKeys.indexOf(item.moduleKey)]}: ${sentence(item.interpretation)}`);
  const narrativeRecommendations = patient.modules
    .filter((item) => item.moduleKey !== "report" && item.recommendation)
    .map((item) => sentence(item.recommendation));

  useEffect(() => () => {
    if (reportPreview) URL.revokeObjectURL(reportPreview.url);
  }, [reportPreview]);

  function openReportPreview(mode: ClinicalReportMode) {
    const report = createClinicalReportFile(
      patient,
      narrativeFindings,
      narrativeRecommendations,
      professional,
      license,
      mode,
    );
    const nextPreview = {
      url: URL.createObjectURL(report.blob),
      fileName: report.fileName,
      mode,
    };
    setReportPreview(nextPreview);
  }

  async function save(
    moduleKey: ModuleKey,
    data: Record<string, unknown>,
    scoreText: string,
    interpretation: string,
    recommendation: string,
  ) {
    setSaving(true);
    try {
      const response = await fetch(`/api/patients/${patient.id}/modules`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          moduleKey,
          result: { data, scoreText, interpretation, recommendation },
        }),
      });
      const payload = (await response.json()) as { patient?: PatientRecord; error?: string };
      if (!response.ok || !payload.patient) throw new Error(payload.error || "No se pudo guardar.");
      onPatientChange(payload.patient);
      onToast(`${moduleLabels[moduleKeys.indexOf(moduleKey)]} guardado en el expediente.`);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "No se pudo guardar el módulo.");
    } finally {
      setSaving(false);
    }
  }

  async function removePatient() {
    const confirmation = window.prompt(
      `Esta acción borra definitivamente el registro y sus módulos.\nEscribe ${patient.patientCode} para confirmar:`,
    );
    if (confirmation !== patient.patientCode) {
      if (confirmation !== null) onToast("El código no coincide. No se borró nada.");
      return;
    }
    const response = await fetch(`/api/patients/${patient.id}`, { method: "DELETE" });
    const payload = (await response.json()) as { error?: string; signInUrl?: string };
    if (response.status === 401 && payload.signInUrl) {
      window.location.href = payload.signInUrl;
      return;
    }
    if (!response.ok) {
      onToast(payload.error || "No se pudo borrar el registro.");
      return;
    }
    onDeleted(patient.id);
    onToast("El registro de prueba y todos sus módulos fueron eliminados.");
  }

  const sourceNote = (
    <p className="evidence-note">
      Cálculos orientativos para apoyo clínico. Verifica contra el protocolo institucional,
      comorbilidades, fármacos, edema y criterio del profesional.
    </p>
  );

  return (
    <div className="workspace-backdrop">
      <section className="clinical-workspace" aria-label={`Expediente de ${patient.firstNames}`}>
        <header className="workspace-header">
          <div>
            <small>EXPEDIENTE {patient.patientCode}</small>
            <h2>{patient.firstNames} {patient.lastNames}</h2>
            <p>{age} años · {patient.sexAtBirth} · {patient.reasonForConsult}</p>
          </div>
          <div className="workspace-actions">
            <button className="danger-button" onClick={removePatient} type="button">Borrar registro de prueba</button>
            <button className="close-button" onClick={onClose} type="button" aria-label="Cerrar">×</button>
          </div>
        </header>

        <div className="workspace-body">
          <nav className="workspace-nav" aria-label="Módulos del expediente">
            {moduleLabels.map((label, index) => (
              <button
                className={active === index ? "active" : ""}
                key={label}
                onClick={() => setActive(index)}
                type="button"
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                {label}
                <i className={completed.has(moduleKeys[index]) ? "done" : ""} />
              </button>
            ))}
          </nav>

          <main className="module-content">
            {active === 0 && (
              <Module title="Registro integral del paciente" subtitle="Historia clínica consolidada">
                <div className="summary-grid">
                  <ResultCard title="Identificación" value={patient.nationalId} interpretation={`${patient.phone} · ${patient.email || "Sin correo"}`} />
                  <ResultCard title="Signos vitales" value={`${patient.vitalSigns.systolic}/${patient.vitalSigns.diastolic} mmHg`} interpretation={`FC ${patient.vitalSigns.heartRate} · SpO₂ ${patient.vitalSigns.spo2}% · T° ${patient.vitalSigns.temperature} °C`} />
                  <ResultCard title="Caídas último año" value={String(patient.fallHistory.fallsLastYear)} interpretation={`Temor a caer: ${patient.fallHistory.fearOfFalling || "No registrado"}`} />
                  <ResultCard title="Dolor" value={`${patient.painScale}/10`} interpretation={patient.functionalGoals || "Sin objetivo funcional registrado"} />
                </div>
                <InfoBlock title="Antecedentes y diagnósticos" value={patient.medicalBackground.diagnoses || "Sin registrar"} />
                <InfoBlock title="Medicamentos / alergias" value={`${patient.medicalBackground.medications || "Sin medicamentos registrados"} · Alergias: ${patient.medicalBackground.allergies || "No registradas"}`} />
                <InfoBlock title="Ayudas y entorno" value={`${patient.medicalBackground.mobilityAids || "Sin ayudas registradas"} · Cuidador: ${patient.caregiver.name || "No registrado"}`} />
                <button className="primary-button" disabled={saving} onClick={() => void save("history", {}, "H.C. revisada", "Registro integral disponible.", "Mantener datos clínicos y medicación actualizados.")} type="button">Confirmar revisión de H.C.</button>
              </Module>
            )}

            {active === 1 && (
              <Module title="Escalas y test geriátricos" subtitle="Aplicación guiada, puntuación automática y selección clínica asistida">
                <AssessmentPanel
                  onResponsesChange={setInstrumentResponses}
                  onSave={(data, scoreText, interpretation, recommendation) =>
                    void save("scales", data, scoreText, interpretation, recommendation)
                  }
                  onTestValuesChange={setFunctionalTestValues}
                  responses={instrumentResponses}
                  saving={saving}
                  suggestions={clinicalSuggestions}
                  testValues={functionalTestValues}
                />
              </Module>
            )}

            {active === 2 && (
              <Module title="Cálculo nutricional" subtitle="Estimaciones antropométricas y requerimientos">
                <div className="clinical-grid">
                  <NumberField label="Peso" suffix="kg" min={25} max={300} value={weight} onChange={setWeight} />
                  <NumberField label="Talla" suffix="cm" min={100} max={220} value={height} onChange={setHeight} />
                  <NumberField label="Perímetro de pantorrilla" suffix="cm" min={10} max={80} value={calf} onChange={setCalf} />
                  <label className="clinical-field"><span>Condición clínica</span><select value={condition} onChange={(event) => setCondition(event.target.value)}><option value="estable">Estable</option><option value="cronica">Enfermedad crónica</option><option value="aguda">Aguda / malnutrición</option></select></label>
                </div>
                <div className="summary-grid">
                  <ResultCard title="IMC" value={`${patientBmi} kg/m²`} interpretation={bmiInterpretation(patientBmi)} />
                  <ResultCard title="Proteína estimada" value={`${nutrition.protein} g/día`} interpretation={`${nutrition.proteinFactor} g/kg/día según condición seleccionada`} />
                  <ResultCard title="Requerimiento calórico" value={`${nutrition.calories} kcal/día`} interpretation={caloricFormula(patient.sexAtBirth)} />
                  <ResultCard title="Masa muscular" value={num(calf) && num(calf) < 31 ? "Señal de riesgo" : num(calf) ? "Sin señal por perímetro" : "Pendiente"} interpretation="Pantorrilla <31 cm requiere ampliar valoración nutricional y muscular." />
                </div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("nutrition", { sexAtBirth: patient.sexAtBirth, age, weight: num(weight), height: num(height), calf: num(calf), condition, formula: caloricFormula(patient.sexAtBirth), bmi: patientBmi, ...nutrition }, `${patientBmi} kg/m²`, bmiInterpretation(patientBmi), "Combinar ejercicio de fuerza progresivo con soporte nutricional coordinado cuando exista riesgo.")} type="button">Guardar nutrición</button>
              </Module>
            )}

            {active === 3 && (
              <Module title="Metabolismo basal y gasto energético" subtitle="Ecuación Mifflin-St Jeor con factores clínicos">
                <div className="clinical-grid">
                  <NumberField label="Peso" suffix="kg" value={weight} onChange={setWeight} />
                  <NumberField label="Talla" suffix="cm" value={height} onChange={setHeight} />
                  <label className="clinical-field"><span>Factor de actividad</span><select value={activity} onChange={(event) => setActivity(event.target.value)}><option value="1.2">1.20 Sedentario</option><option value="1.3">1.30 Ligero</option><option value="1.5">1.50 Moderado</option><option value="1.7">1.70 Alto</option></select></label>
                  <label className="clinical-field"><span>Factor de estrés</span><select value={stress} onChange={(event) => setStress(event.target.value)}><option value="1">1.00 Sin estrés adicional</option><option value="1.1">1.10 Leve</option><option value="1.2">1.20 Moderado</option><option value="1.3">1.30 Alto</option></select></label>
                </div>
                <div className="summary-grid two"><ResultCard title="Metabolismo basal" value={`${metabolism.basal} kcal/día`} interpretation={caloricFormula(patient.sexAtBirth)} /><ResultCard title="Gasto energético total" value={`${metabolism.total} kcal/día`} interpretation="Requerimiento basal multiplicado por actividad y estrés" /></div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("metabolism", { sexAtBirth: patient.sexAtBirth, age, weight: num(weight), height: num(height), formula: caloricFormula(patient.sexAtBirth), activity: num(activity), stress: num(stress), ...metabolism }, `${metabolism.total} kcal/día`, "Gasto energético total estimado.", "Ajustar con evolución de peso, ingesta y tolerancia al ejercicio.")} type="button">Guardar metabolismo</button>
              </Module>
            )}

            {active === 4 && (
              <Module title="Hidratación y balance hídrico" subtitle="Registro diario orientativo">
                <div className="clinical-grid three">
                  <NumberField label="Peso" suffix="kg" value={weight} onChange={setWeight} />
                  <NumberField label="Ingresos diarios" suffix="mL" value={intake} onChange={setIntake} />
                  <NumberField label="Egresos registrados" suffix="mL" value={output} onChange={setOutput} />
                </div>
                <div className="summary-grid three"><ResultCard title="Requerimiento orientativo" value={`${fluid.target} mL/día`} interpretation="30 mL/kg/día; individualizar" /><ResultCard title="Cobertura" value={`${fluid.coverage}%`} interpretation={fluid.coverage < 80 ? "Ingesta registrada baja respecto al objetivo" : "Cobertura registrada aceptable"} /><ResultCard title="Balance" value={`${fluid.balance} mL`} interpretation={fluid.balance < 0 ? "Balance negativo" : "Balance no negativo"} /></div>
                <div className="warning-box">Individualizar si existe insuficiencia cardiaca o renal, edema, fiebre, pérdidas anormales o restricción médica de líquidos.</div>
                <button className="primary-button" disabled={saving} onClick={() => void save("hydration", { weight: num(weight), intake: num(intake), output: num(output), ...fluid }, `${fluid.coverage}% del objetivo`, fluid.coverage < 80 ? "Posible riesgo de hidratación insuficiente." : "Cobertura hídrica registrada aceptable.", "Revisar signos clínicos, pérdidas, restricción médica y patrón de ingesta.")} type="button">Guardar hidratación</button>
              </Module>
            )}

            {active === 5 && (
              <Module title="Sistema energético y METs" subtitle="Catálogo de actividades para personas mayores y carga terapéutica">
                <div className="clinical-grid">
                  <label className="clinical-field">
                    <span>Actividad de referencia</span>
                    <select
                      onChange={(event) => {
                        const id = event.target.value;
                        setSelectedMetActivity(id);
                        const selected = metActivityCatalog.find((item) => item.id === id);
                        if (selected) {
                          setExercise(selected.name);
                          setMet(String(selected.met));
                        }
                      }}
                      value={selectedMetActivity}
                    >
                      <option value="custom">Actividad personalizada</option>
                      {metActivityCatalog.map((item) => (
                        <option key={item.id} value={item.id}>{item.category} · {item.name} · {item.met} MET60+</option>
                      ))}
                    </select>
                  </label>
                  <label className="clinical-field"><span>Descripción de la actividad</span><input value={exercise} onChange={(event) => { setExercise(event.target.value); setSelectedMetActivity("custom"); }} /></label>
                  <NumberField label="Intensidad" suffix="MET" value={met} onChange={setMet} />
                  <NumberField label="Duración" suffix="min" value={minutes} onChange={setMinutes} />
                  <NumberField label="Peso" suffix="kg" value={weight} onChange={setWeight} />
                </div>
                <div className="summary-grid two"><ResultCard title="Intensidad" value={exerciseResult.intensity} interpretation={`${met} MET`} /><ResultCard title="Consumo estimado" value={`${exerciseResult.calories} kcal`} interpretation={`${minutes} minutos de ${exercise}`} /></div>
                <p className="evidence-note">
                  Catálogo: <a href={metCatalogReference.url} rel="noreferrer" target="_blank">{metCatalogReference.label}</a>
                  {" "}La fórmula de gasto calórico permanece sin cambios hasta incorporar el protocolo que proporcionará el responsable del proyecto.
                </p>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("mets", { activityId: selectedMetActivity, exercise, met: num(met), minutes: num(minutes), weight: num(weight), ...exerciseResult }, `${met} MET · ${exerciseResult.calories} kcal`, `${exerciseResult.intensity} para la actividad registrada.`, "Monitorizar respuesta cardiovascular, síntomas y esfuerzo percibido durante la sesión.")} type="button">Guardar actividad</button>
              </Module>
            )}

            {active === 6 && (
              <Module title="Consumo y balance energético" subtitle="Comparación entre ingesta y requerimiento">
                <div className="clinical-grid two"><NumberField label="Consumo diario" suffix="kcal" value={consumed} onChange={setConsumed} /><ResultCard title="Requerimiento automático" value={`${requiredCalories} kcal/día`} interpretation={caloricFormula(patient.sexAtBirth)} /></div>
                <div className="summary-grid three"><ResultCard title="Consumo" value={`${energy.percentage}%`} interpretation="Porcentaje del requerimiento" /><ResultCard title="Diferencia" value={`${energy.difference} kcal`} interpretation="Consumo menos requerimiento" /><ResultCard title="Clasificación" value={energy.status} interpretation="Rango neutro: 90–110%" /></div>
                <button className="primary-button" disabled={saving} onClick={() => void save("energy", { consumed: num(consumed), required: requiredCalories, ...energy }, `${energy.percentage}% · ${energy.status}`, `Balance energético: ${energy.status}.`, energy.status === "Déficit" ? "Coordinar soporte nutricional y graduar la carga de rehabilitación." : "Mantener vigilancia de tolerancia, peso y composición corporal.")} type="button">Guardar balance</button>
              </Module>
            )}

            {active === 7 && (
              <Module title="Fuerza de agarre" subtitle="Cinco intentos por mano; se conserva el mejor valor de cada lado">
                <div className="grip-groups">
                  {["Mano derecha", "Mano izquierda"].map((hand, handIndex) => (
                    <fieldset key={hand}><legend>{hand}</legend><div className="grip-attempt-grid">{[0, 1, 2, 3, 4].map((attempt) => { const index = handIndex * 5 + attempt; return <NumberField key={attempt} label={`Intento ${attempt + 1}`} suffix="kg" value={gripValues[index]} onChange={(value) => setGripValues((current) => current.map((item, itemIndex) => itemIndex === index ? value : item))} />; })}</div></fieldset>
                  ))}
                </div>
                <div className="summary-grid three">
                  <ResultCard title="Mejor mano derecha" value={`${rightGrip.best} kg`} interpretation="Mejor valor de cinco intentos" />
                  <ResultCard title="Mejor mano izquierda" value={`${leftGrip.best} kg`} interpretation="Mejor valor de cinco intentos" />
                  <ResultCard title="Clasificación global" value={grip.best < grip.cutoff ? "Fuerza reducida" : "Sobre punto de corte"} interpretation={`${grip.interpretation} Punto de corte actual: ${grip.cutoff} kg.`} />
                </div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("grip", { values: gripValues.map(num), rightBest: rightGrip.best, leftBest: leftGrip.best, ...grip }, `Derecha ${rightGrip.best} kg · Izquierda ${leftGrip.best} kg`, grip.interpretation, "Prescribir fuerza progresiva individualizada y correlacionar con desempeño físico.")} type="button">Guardar dinamometría</button>
              </Module>
            )}

            {active === 8 && (
              <Module title="Clasificación de fragilidad" subtitle="Fenotipo de Fried: cinco criterios">
                <div className="criteria-list">
                  {["Pérdida de peso no intencional", "Agotamiento autorreportado", "Baja actividad física", "Lentitud de la marcha", "Debilidad muscular"].map((label, index) => (
                    <label key={label}><input checked={fried[index]} onChange={(event) => setFried((current) => current.map((value, itemIndex) => itemIndex === index ? event.target.checked : value))} type="checkbox" /><span><strong>{label}</strong><small>{fried[index] ? "Criterio presente" : "Criterio ausente"}</small></span></label>
                  ))}
                </div>
                <div className="summary-grid two"><ResultCard title="Criterios presentes" value={`${frailty.score}/5`} interpretation="Suma del fenotipo" /><ResultCard title="Clasificación" value={frailty.classification} interpretation="0 robusto · 1–2 pre-frágil · 3–5 frágil" /></div>
                <button className="primary-button" disabled={saving} onClick={() => void save("frailty", { criteria: fried, ...frailty }, `${frailty.score}/5 · ${frailty.classification}`, `Fenotipo compatible con estado ${frailty.classification.toLowerCase()}.`, "Priorizar ejercicio multicomponente, fuerza, equilibrio y coordinación interdisciplinaria según tolerancia.")} type="button">Guardar fragilidad</button>
              </Module>
            )}

            {active === 9 && (
              <Module title="Informe final automatizado" subtitle={`${completed.size}/10 módulos disponibles para consolidación`}>
                <div id="clinical-report" className="clinical-report">
                  <div className="report-brand"><span>VIG</span><div><strong>Valoración Integral Geriátrica</strong><small>Informe fisioterapéutico consolidado</small></div></div>
                  <h2>{patient.firstNames} {patient.lastNames}</h2>
                  <p className="report-meta">{patient.patientCode} · {patient.nationalId} · {age} años · Fecha: {new Date().toLocaleDateString("es-EC")}</p>
                  <ReportSection title="Perfil e historia clínica">
                    <p>
                      Se realizó la Valoración Integral Geriátrica de {patient.firstNames} {patient.lastNames},
                      paciente de {age} años, quien consulta por {patient.reasonForConsult.toLowerCase()}.
                      {patient.medicalBackground.diagnoses
                        ? ` En el expediente constan los siguientes diagnósticos o antecedentes relevantes: ${patient.medicalBackground.diagnoses}.`
                        : " No se registraron diagnósticos médicos adicionales en la historia clínica."}
                      {patient.functionalGoals
                        ? ` El objetivo funcional expresado es ${patient.functionalGoals.toLowerCase()}.`
                        : " El objetivo funcional específico permanece pendiente de documentación."}
                      {patient.fallHistory.fallsLastYear > 0
                        ? ` Durante el último año se reportaron ${patient.fallHistory.fallsLastYear} caída(s), dato que debe integrarse al análisis de seguridad y movilidad.`
                        : " No se reportaron caídas durante el último año."}
                    </p>
                  </ReportSection>
                  <ReportSection title="Síntesis de la valoración funcional">
                    <p>
                      {narrativeFindings.length
                        ? `Los módulos completados muestran los siguientes hallazgos: ${narrativeFindings.join(" ")}`
                        : "Todavía no se han guardado resultados suficientes para construir una síntesis funcional. Complete las valoraciones correspondientes antes de emitir el documento."}
                    </p>
                  </ReportSection>
                  <ReportSection title="Conclusiones y recomendaciones">
                    <p>
                      {narrativeRecommendations.length
                        ? `De acuerdo con los hallazgos registrados y sujeto a confirmación profesional, se recomienda lo siguiente: ${narrativeRecommendations.join(" ")}`
                        : "Las conclusiones y recomendaciones se generarán cuando el profesional complete y guarde los módulos clínicos."}
                    </p>
                  </ReportSection>
                  <div className="report-signature"><div><span>{professional || "Nombre del profesional"}</span><small>Fisioterapeuta · {license || "Registro profesional"}</small></div><div><span>Firma</span><small>Fecha y sello</small></div></div>
                  <p className="report-disclaimer">Documento de apoyo a la decisión clínica. Los cálculos y clasificaciones requieren confirmación profesional y no constituyen un diagnóstico médico autónomo.</p>
                </div>
                <div className="clinical-grid two no-print">
                  <label className="clinical-field"><span>Profesional responsable</span><input value={professional} onChange={(event) => setProfessional(event.target.value)} /></label>
                  <label className="clinical-field"><span>Registro profesional</span><input value={license} onChange={(event) => setLicense(event.target.value)} /></label>
                </div>
                <div className="report-actions no-print">
                  <button className="secondary-button" disabled={saving} onClick={() => void save("report", { professional, license }, "Informe preparado", "Expediente consolidado para revisión y firma.", "Revisar cada hallazgo antes de emitir el informe.")} type="button">Guardar preparación</button>
                  <button className="secondary-button" onClick={() => openReportPreview("summary")} type="button">Informe resumido</button>
                  <button className="primary-button" onClick={() => openReportPreview("complete")} type="button">Informe completo</button>
                </div>
              </Module>
            )}
          </main>
        </div>
      </section>
      {reportPreview && (
        <div className="pdf-preview-backdrop" role="dialog" aria-modal="true" aria-label="Vista previa del informe PDF">
          <section className="pdf-preview-dialog">
            <header>
              <div>
                <small>INFORME FINAL</small>
                <h3>{reportPreview.mode === "complete" ? "Informe clínico completo" : "Informe clínico resumido"}</h3>
                <p>Vista previa. Revisa el documento antes de descargarlo.</p>
              </div>
              <button className="close-button" onClick={() => setReportPreview(null)} type="button" aria-label="Cerrar vista previa">×</button>
            </header>
            <iframe src={reportPreview.url} title={`Informe PDF de ${patient.firstNames} ${patient.lastNames}`} />
            <footer>
              <button className="secondary-button" onClick={() => setReportPreview(null)} type="button">Cerrar</button>
              <a className="primary-button" href={reportPreview.url} download={reportPreview.fileName}>Descargar PDF</a>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

function Module({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <section className="clinical-module"><header><small>MÓDULO CLÍNICO</small><h3>{title}</h3><p>{subtitle}</p></header>{children}</section>;
}

function InfoBlock({ title, value }: { title: string; value: string }) {
  return <div className="info-block"><strong>{title}</strong><p>{value}</p></div>;
}

function ReportSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="report-section"><h3>{title}</h3>{children}</section>;
}
