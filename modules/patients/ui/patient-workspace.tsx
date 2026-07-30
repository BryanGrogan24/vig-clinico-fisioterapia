"use client";

import { useMemo, useState } from "react";
import {
  bmi,
  bmiInterpretation,
  energyBalance,
  friedAssessment,
  gripAssessment,
  hydration,
  metExercise,
  mifflin,
  nutritionEstimate,
  scaleInterpretation,
} from "@/modules/assessments/domain/clinical-calculations";
import {
  calculateAge,
  moduleKeys,
  type ModuleKey,
  type PatientRecord,
} from "../domain/patient";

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
  const [met, setMet] = useState("3");
  const [minutes, setMinutes] = useState("30");
  const [exercise, setExercise] = useState("Caminata terapéutica");
  const [consumed, setConsumed] = useState("");
  const [required, setRequired] = useState(String(Math.round(num(weight) * 30)));
  const [gripValues, setGripValues] = useState(["", "", "", "", "", ""]);
  const [fried, setFried] = useState([false, false, false, false, false]);
  const [professional, setProfessional] = useState("");
  const [license, setLicense] = useState("");
  const [scales, setScales] = useState<Record<string, string>>({
    Barthel: "", Katz: "", Lawton: "", Tinetti: "", SPPB: "",
    Downton: "", "MNA-SF": "", Yesavage: "", Pfeiffer: "",
  });

  const saved = useMemo(
    () => new Map(patient.modules.map((item) => [item.moduleKey, item])),
    [patient.modules],
  );
  const completed = new Set<ModuleKey>(["history", ...patient.modules.map((item) => item.moduleKey)]);
  const age = calculateAge(patient.birthDate) ?? 0;
  const nutrition = nutritionEstimate(num(weight), condition);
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
  const energy = energyBalance(num(consumed), num(required));
  const grip = gripAssessment(patient.sexAtBirth, gripValues.map(num));
  const frailty = friedAssessment(fried);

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

  function saveScales() {
    const interpretations = Object.entries(scales).map(([name, raw]) => {
      if (name === "Katz") {
        return `${name}: ${raw ? `categoría ${raw}` : "sin registrar"}`;
      }
      return `${name}: ${raw === "" ? "sin registrar" : scaleInterpretation(name, num(raw))}`;
    });
    const filled = Object.values(scales).filter((value) => value !== "").length;
    void save(
      "scales",
      scales,
      `${filled}/9 escalas registradas`,
      interpretations.join(" · "),
      "Integrar los resultados con marcha, AVD, cognición, ánimo y riesgo de caídas; confirmar hallazgos con juicio clínico.",
    );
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
              <Module title="Escalas y test geriátricos" subtitle="Registra el puntaje total obtenido por el profesional">
                <div className="clinical-grid three">
                  {[
                    ["Barthel", 0, 100], ["Lawton", 0, 8], ["Tinetti", 0, 28],
                    ["SPPB", 0, 12], ["Downton", 0, 11], ["MNA-SF", 0, 14],
                    ["Yesavage", 0, 15], ["Pfeiffer", 0, 10],
                  ].map(([name, min, max]) => (
                    <NumberField key={String(name)} label={`${name} (${min}–${max})`} min={Number(min)} max={Number(max)} value={scales[String(name)]} onChange={(value) => setScales((current) => ({ ...current, [String(name)]: value }))} />
                  ))}
                  <label className="clinical-field">
                    <span>Katz (categoría A–G)</span>
                    <select value={scales.Katz} onChange={(event) => setScales((current) => ({ ...current, Katz: event.target.value }))}>
                      <option value="">Seleccionar</option>
                      {"ABCDEFG".split("").map((value) => <option key={value}>{value}</option>)}
                    </select>
                  </label>
                </div>
                <div className="interpretation-list">
                  {Object.entries(scales).map(([name, value]) => value !== "" && (
                    <p key={name}><strong>{name}:</strong> {name === "Katz" ? `Categoría ${value}; interpretar según las AVD afectadas.` : scaleInterpretation(name, num(value))}</p>
                  ))}
                </div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={saveScales} type="button">Guardar escalas</button>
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
                  <ResultCard title="Energía estimada" value={`${nutrition.calories} kcal/día`} interpretation="Referencia inicial de 30 kcal/kg/día" />
                  <ResultCard title="Masa muscular" value={num(calf) && num(calf) < 31 ? "Señal de riesgo" : num(calf) ? "Sin señal por perímetro" : "Pendiente"} interpretation="Pantorrilla <31 cm requiere ampliar valoración nutricional y muscular." />
                </div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("nutrition", { weight: num(weight), height: num(height), calf: num(calf), condition, bmi: patientBmi, ...nutrition }, `${patientBmi} kg/m²`, bmiInterpretation(patientBmi), "Combinar ejercicio de fuerza progresivo con soporte nutricional coordinado cuando exista riesgo.")} type="button">Guardar nutrición</button>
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
                <div className="summary-grid two"><ResultCard title="Metabolismo basal" value={`${metabolism.basal} kcal/día`} interpretation="Estimación en reposo" /><ResultCard title="Gasto energético total" value={`${metabolism.total} kcal/día`} interpretation="Incluye actividad y estrés seleccionados" /></div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("metabolism", { activity: num(activity), stress: num(stress), ...metabolism }, `${metabolism.total} kcal/día`, "Gasto energético total estimado.", "Ajustar con evolución de peso, ingesta y tolerancia al ejercicio.")} type="button">Guardar metabolismo</button>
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
              <Module title="Sistema energético y METs" subtitle="Carga estimada de la actividad terapéutica">
                <div className="clinical-grid">
                  <label className="clinical-field"><span>Actividad</span><input value={exercise} onChange={(event) => setExercise(event.target.value)} /></label>
                  <NumberField label="Intensidad" suffix="MET" value={met} onChange={setMet} />
                  <NumberField label="Duración" suffix="min" value={minutes} onChange={setMinutes} />
                  <NumberField label="Peso" suffix="kg" value={weight} onChange={setWeight} />
                </div>
                <div className="summary-grid two"><ResultCard title="Intensidad" value={exerciseResult.intensity} interpretation={`${met} MET`} /><ResultCard title="Consumo estimado" value={`${exerciseResult.calories} kcal`} interpretation={`${minutes} minutos de ${exercise}`} /></div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("mets", { exercise, met: num(met), minutes: num(minutes), weight: num(weight), ...exerciseResult }, `${met} MET · ${exerciseResult.calories} kcal`, `${exerciseResult.intensity} para la actividad registrada.`, "Monitorizar respuesta cardiovascular, síntomas y esfuerzo percibido durante la sesión.")} type="button">Guardar actividad</button>
              </Module>
            )}

            {active === 6 && (
              <Module title="Consumo y balance energético" subtitle="Comparación entre ingesta y requerimiento">
                <div className="clinical-grid two"><NumberField label="Consumo diario" suffix="kcal" value={consumed} onChange={setConsumed} /><NumberField label="Requerimiento estimado" suffix="kcal" value={required} onChange={setRequired} /></div>
                <div className="summary-grid three"><ResultCard title="Consumo" value={`${energy.percentage}%`} interpretation="Porcentaje del requerimiento" /><ResultCard title="Diferencia" value={`${energy.difference} kcal`} interpretation="Consumo menos requerimiento" /><ResultCard title="Clasificación" value={energy.status} interpretation="Rango neutro: 90–110%" /></div>
                <button className="primary-button" disabled={saving} onClick={() => void save("energy", { consumed: num(consumed), required: num(required), ...energy }, `${energy.percentage}% · ${energy.status}`, `Balance energético: ${energy.status}.`, energy.status === "Déficit" ? "Coordinar soporte nutricional y graduar la carga de rehabilitación." : "Mantener vigilancia de tolerancia, peso y composición corporal.")} type="button">Guardar balance</button>
              </Module>
            )}

            {active === 7 && (
              <Module title="Fuerza de agarre" subtitle="Tres intentos por mano; se utiliza el mejor valor">
                <div className="grip-groups">
                  {["Mano derecha", "Mano izquierda"].map((hand, handIndex) => (
                    <fieldset key={hand}><legend>{hand}</legend><div className="clinical-grid three">{[0, 1, 2].map((attempt) => { const index = handIndex * 3 + attempt; return <NumberField key={attempt} label={`Intento ${attempt + 1}`} suffix="kg" value={gripValues[index]} onChange={(value) => setGripValues((current) => current.map((item, itemIndex) => itemIndex === index ? value : item))} />; })}</div></fieldset>
                  ))}
                </div>
                <div className="summary-grid two"><ResultCard title="Mejor registro" value={`${grip.best} kg`} interpretation={`Punto de corte: ${grip.cutoff} kg`} /><ResultCard title="Clasificación" value={grip.best < grip.cutoff ? "Fuerza reducida" : "Sobre punto de corte"} interpretation={grip.interpretation} /></div>
                {sourceNote}
                <button className="primary-button" disabled={saving} onClick={() => void save("grip", { values: gripValues.map(num), ...grip }, `${grip.best} kg`, grip.interpretation, "Prescribir fuerza progresiva individualizada y correlacionar con desempeño físico.")} type="button">Guardar dinamometría</button>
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
                    <p><strong>Motivo:</strong> {patient.reasonForConsult}</p>
                    <p><strong>Diagnósticos:</strong> {patient.medicalBackground.diagnoses || "No registrados"}</p>
                    <p><strong>Objetivo funcional:</strong> {patient.functionalGoals || "No registrado"}</p>
                  </ReportSection>
                  <div className="report-metrics">
                    {(["nutrition", "grip", "frailty", "scales"] as ModuleKey[]).map((key) => (
                      <div key={key}><small>{moduleLabels[moduleKeys.indexOf(key)]}</small><strong>{saved.get(key)?.scoreText || "Pendiente"}</strong><span>{saved.get(key)?.interpretation || "Módulo aún no guardado."}</span></div>
                    ))}
                  </div>
                  <ReportSection title="Diagnóstico funcional fisioterapéutico consolidado">
                    {patient.modules.length ? patient.modules.filter((item) => item.moduleKey !== "report").map((item) => <p key={item.moduleKey}><strong>{moduleLabels[moduleKeys.indexOf(item.moduleKey)]}:</strong> {item.interpretation}</p>) : <p>Complete y guarde los módulos para construir el diagnóstico consolidado.</p>}
                  </ReportSection>
                  <ReportSection title="Conclusiones y recomendaciones">
                    {patient.modules.filter((item) => item.recommendation).map((item) => <p key={item.moduleKey}>• {item.recommendation}</p>)}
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
                  <button className="primary-button" onClick={() => window.print()} type="button">Generar / guardar PDF</button>
                </div>
              </Module>
            )}
          </main>
        </div>
      </section>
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
