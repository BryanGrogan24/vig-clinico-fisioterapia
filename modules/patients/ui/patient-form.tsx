"use client";

import { useMemo, useState } from "react";
import {
  emptyPatient,
  hasErrors,
  type FieldErrors,
  type PatientInput,
  type PatientSummary,
  validatePatient,
} from "../domain/patient";

type PatientFormProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (patient: PatientSummary) => void;
};

const steps = [
  { label: "Identificación", fields: ["nationalId", "firstNames", "lastNames", "birthDate", "sexAtBirth", "phone"] },
  { label: "Antecedentes", fields: ["medicalDiagnoses", "comorbidities", "allergies", "medications"] },
  { label: "Consulta", fields: ["reasonForConsult", "painScale", "functionalGoals"] },
  { label: "Caídas", fields: ["fallsLastYear", "fearOfFalling"] },
  { label: "Signos vitales", fields: ["systolic", "diastolic", "heartRate", "respiratoryRate", "spo2", "temperature", "weight", "height", "consent"] },
] as const;

function Field({
  label,
  name,
  value,
  error,
  required,
  type = "text",
  placeholder,
  hint,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  name: keyof PatientInput;
  value: string;
  error?: string;
  required?: boolean;
  type?: string;
  placeholder?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  onChange: (name: keyof PatientInput, value: string) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={name}>
        {label} {required && <span>*</span>}
      </label>
      <input
        className={error ? "invalid" : ""}
        id={name}
        max={max}
        min={min}
        name={name}
        onChange={(event) => onChange(name, event.target.value)}
        placeholder={placeholder}
        step={step}
        type={type}
        value={value}
      />
      {error ? <div className="field-error">{error}</div> : hint ? <div className="field-hint">{hint}</div> : null}
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  error,
  required,
  options,
  onChange,
}: {
  label: string;
  name: keyof PatientInput;
  value: string;
  error?: string;
  required?: boolean;
  options: string[];
  onChange: (name: keyof PatientInput, value: string) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={name}>
        {label} {required && <span>*</span>}
      </label>
      <select
        className={error ? "invalid" : ""}
        id={name}
        name={name}
        onChange={(event) => onChange(name, event.target.value)}
        value={value}
      >
        <option value="">Seleccionar</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}

function TextAreaField({
  label,
  name,
  value,
  error,
  required,
  placeholder,
  onChange,
}: {
  label: string;
  name: keyof PatientInput;
  value: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  onChange: (name: keyof PatientInput, value: string) => void;
}) {
  return (
    <div className="field full">
      <label htmlFor={name}>
        {label} {required && <span>*</span>}
      </label>
      <textarea
        className={error ? "invalid" : ""}
        id={name}
        name={name}
        onChange={(event) => onChange(name, event.target.value)}
        placeholder={placeholder}
        value={value}
      />
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}

export function PatientForm({ open, onClose, onCreated }: PatientFormProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState<PatientInput>(emptyPatient);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const currentFields = useMemo(
    () => new Set<keyof PatientInput>(steps[currentStep].fields),
    [currentStep],
  );

  if (!open) return null;

  function updateField(name: keyof PatientInput, value: string | boolean) {
    setForm((current) => ({ ...current, [name]: value }));
    if (errors[name]) {
      setErrors((current) => ({ ...current, [name]: undefined }));
    }
  }

  function closeAndReset() {
    setCurrentStep(0);
    setForm(emptyPatient);
    setErrors({});
    setSubmitError("");
    onClose();
  }

  function validateCurrentStep() {
    const allErrors = validatePatient(form);
    const stepErrors = Object.fromEntries(
      Object.entries(allErrors).filter(([field]) =>
        currentFields.has(field as keyof PatientInput),
      ),
    ) as FieldErrors;
    setErrors((current) => ({ ...current, ...stepErrors }));
    return !hasErrors(stepErrors);
  }

  function nextStep() {
    if (!validateCurrentStep()) return;
    setCurrentStep((current) => Math.min(current + 1, steps.length - 1));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validatePatient(form);
    setErrors(validation);
    setSubmitError("");

    if (hasErrors(validation)) {
      const firstInvalidStep = steps.findIndex((step) =>
        step.fields.some((field) => validation[field as keyof PatientInput]),
      );
      if (firstInvalidStep >= 0) setCurrentStep(firstInvalidStep);
      setSubmitError("Revisa los campos marcados antes de guardar la historia clínica.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = (await response.json()) as {
        patient?: PatientSummary;
        error?: string;
        errors?: FieldErrors;
      };
      if (!response.ok || !payload.patient) {
        if (payload.errors) setErrors(payload.errors);
        throw new Error(payload.error || "No fue posible guardar el paciente.");
      }
      onCreated(payload.patient);
      closeAndReset();
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Ocurrió un error inesperado al guardar.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) closeAndReset();
    }}>
      <section className="drawer" aria-label="Registro integral del paciente">
        <div className="drawer-header">
          <div>
            <small>Módulo 01 · Historia clínica</small>
            <h2>Nuevo paciente</h2>
          </div>
          <button aria-label="Cerrar formulario" className="close-button" onClick={closeAndReset} type="button">
            ×
          </button>
        </div>

        <div className="stepper" aria-label="Progreso del formulario">
          {steps.map((stepItem, index) => (
            <div
              className={`step ${index === currentStep ? "active" : ""} ${index < currentStep ? "complete" : ""}`}
              key={stepItem.label}
            >
              <span className="step-index">0{index + 1}</span>
              {stepItem.label}
            </div>
          ))}
        </div>

        <form className="patient-form" onSubmit={submit} noValidate>
          {submitError && <div className="form-error-banner">{submitError}</div>}

          {currentStep === 0 && (
            <>
              <div className="form-section-title">
                <div>
                  <h3>Identificación y red de apoyo</h3>
                  <p>Datos demográficos necesarios para individualizar la valoración y mantener un contacto clínico seguro.</p>
                </div>
                <span className="required-note">* Campos obligatorios</span>
              </div>
              <div className="form-grid">
                <Field label="Documento de identidad" name="nationalId" value={form.nationalId} error={errors.nationalId} required placeholder="Ej. 0912345678" onChange={updateField} />
                <Field label="Fecha de nacimiento" name="birthDate" value={form.birthDate} error={errors.birthDate} required type="date" onChange={updateField} />
                <Field label="Nombres" name="firstNames" value={form.firstNames} error={errors.firstNames} required placeholder="Nombres completos" onChange={updateField} />
                <Field label="Apellidos" name="lastNames" value={form.lastNames} error={errors.lastNames} required placeholder="Apellidos completos" onChange={updateField} />
                <SelectField label="Sexo al nacer" name="sexAtBirth" value={form.sexAtBirth} error={errors.sexAtBirth} required options={["Femenino", "Masculino", "Intersexual", "No especifica"]} onChange={updateField} />
                <Field label="Identidad de género" name="genderIdentity" value={form.genderIdentity} error={errors.genderIdentity} placeholder="Opcional" onChange={updateField} />
                <SelectField label="Estado civil" name="maritalStatus" value={form.maritalStatus} error={errors.maritalStatus} options={["Soltero/a", "Casado/a", "Unión de hecho", "Divorciado/a", "Viudo/a"]} onChange={updateField} />
                <SelectField label="Nivel educativo" name="education" value={form.education} error={errors.education} options={["Sin escolaridad", "Primaria", "Secundaria", "Técnico", "Universitario", "Posgrado"]} onChange={updateField} />
                <Field label="Ocupación anterior o actual" name="occupation" value={form.occupation} error={errors.occupation} placeholder="Ej. Docente jubilado" onChange={updateField} />
                <Field label="Teléfono" name="phone" value={form.phone} error={errors.phone} required type="tel" placeholder="+593 999 999 999" onChange={updateField} />
                <Field label="Correo electrónico" name="email" value={form.email} error={errors.email} type="email" placeholder="paciente@correo.com" onChange={updateField} />
                <Field label="Ciudad" name="city" value={form.city} error={errors.city} placeholder="Ciudad de residencia" onChange={updateField} />
                <div className="field full">
                  <label htmlFor="address">Dirección</label>
                  <input id="address" name="address" onChange={(event) => updateField("address", event.target.value)} placeholder="Dirección domiciliaria" value={form.address} />
                </div>
                <div className="subsection">
                  <h4>Contacto de emergencia</h4>
                  <p>Persona a contactar ante una eventualidad durante la atención.</p>
                </div>
                <Field label="Nombre completo" name="emergencyName" value={form.emergencyName} error={errors.emergencyName} required onChange={updateField} />
                <Field label="Parentesco" name="emergencyRelationship" value={form.emergencyRelationship} error={errors.emergencyRelationship} placeholder="Ej. Hija" onChange={updateField} />
                <Field label="Teléfono de emergencia" name="emergencyPhone" value={form.emergencyPhone} error={errors.emergencyPhone} required type="tel" onChange={updateField} />
                <Field label="Cuidador principal" name="caregiverName" value={form.caregiverName} error={errors.caregiverName} placeholder="Si corresponde" onChange={updateField} />
                <Field label="Teléfono del cuidador" name="caregiverPhone" value={form.caregiverPhone} error={errors.caregiverPhone} type="tel" onChange={updateField} />
              </div>
            </>
          )}

          {currentStep === 1 && (
            <>
              <div className="form-section-title">
                <div>
                  <h3>Antecedentes clínicos</h3>
                  <p>Registra condiciones relevantes para la seguridad, el pronóstico funcional y la planificación fisioterapéutica.</p>
                </div>
              </div>
              <div className="form-grid">
                <TextAreaField label="Diagnósticos médicos actuales" name="medicalDiagnoses" value={form.medicalDiagnoses} error={errors.medicalDiagnoses} placeholder="Diagnóstico, año y estado actual" onChange={updateField} />
                <TextAreaField label="Comorbilidades" name="comorbidities" value={form.comorbidities} error={errors.comorbidities} placeholder="Ej. HTA, diabetes tipo 2, osteoartrosis..." onChange={updateField} />
                <TextAreaField label="Alergias y reacciones adversas" name="allergies" value={form.allergies} error={errors.allergies} placeholder="Medicamentos, alimentos u otras; escribe “Niega” si no refiere" onChange={updateField} />
                <TextAreaField label="Medicación habitual" name="medications" value={form.medications} error={errors.medications} placeholder="Nombre, dosis y frecuencia si se conoce" onChange={updateField} />
                <TextAreaField label="Antecedentes quirúrgicos y hospitalizaciones" name="surgicalHistory" value={form.surgicalHistory} error={errors.surgicalHistory} onChange={updateField} />
                <TextAreaField label="Ayudas técnicas y dispositivos" name="mobilityAids" value={form.mobilityAids} error={errors.mobilityAids} placeholder="Bastón, andador, silla de ruedas, prótesis, ortesis..." onChange={updateField} />
              </div>
            </>
          )}

          {currentStep === 2 && (
            <>
              <div className="form-section-title">
                <div>
                  <h3>Consulta fisioterapéutica</h3>
                  <p>Define el problema principal desde la perspectiva clínica y los objetivos funcionales del paciente.</p>
                </div>
              </div>
              <div className="form-grid">
                <TextAreaField label="Motivo de consulta" name="reasonForConsult" value={form.reasonForConsult} error={errors.reasonForConsult} required placeholder="Síntomas, limitaciones y evolución" onChange={updateField} />
                <Field label="Origen de la referencia" name="referralSource" value={form.referralSource} error={errors.referralSource} placeholder="Medicina, familiar, consulta directa..." onChange={updateField} />
                <Field label="Dolor actual (0–10)" name="painScale" value={form.painScale} error={errors.painScale} type="number" min={0} max={10} hint="0 = sin dolor · 10 = peor dolor imaginable" onChange={updateField} />
                <TextAreaField label="Metas funcionales expresadas por el paciente" name="functionalGoals" value={form.functionalGoals} error={errors.functionalGoals} placeholder="Ej. Caminar hasta la tienda sin ayuda y sin miedo a caer" onChange={updateField} />
              </div>
            </>
          )}

          {currentStep === 3 && (
            <>
              <div className="form-section-title">
                <div>
                  <h3>Historial de caídas</h3>
                  <p>Identifica eventos recientes y factores contextuales que orientarán el tamizaje de riesgo y el plan preventivo.</p>
                </div>
              </div>
              <div className="form-grid">
                <Field label="Caídas en los últimos 12 meses" name="fallsLastYear" value={form.fallsLastYear} error={errors.fallsLastYear} required type="number" min={0} max={50} onChange={updateField} />
                <Field label="Fecha de la última caída" name="lastFallDate" value={form.lastFallDate} error={errors.lastFallDate} type="date" onChange={updateField} />
                <SelectField label="¿Tiene temor a caer?" name="fearOfFalling" value={form.fearOfFalling} error={errors.fearOfFalling} options={["No", "Sí, leve", "Sí, moderado", "Sí, intenso"]} onChange={updateField} />
                <TextAreaField label="Contexto, consecuencias y mecanismo" name="fallContext" value={form.fallContext} error={errors.fallContext} placeholder="Lugar, actividad, síntomas previos, lesiones y atención recibida" onChange={updateField} />
              </div>
            </>
          )}

          {currentStep === 4 && (
            <>
              <div className="form-section-title">
                <div>
                  <h3>Constantes vitales y antropometría</h3>
                  <p>Valores basales de la sesión. La aplicación bloquea cifras imposibles, pero la interpretación final corresponde al profesional.</p>
                </div>
                <span className="required-note">* Campos obligatorios</span>
              </div>
              <div className="form-grid three">
                <Field label="PA sistólica (mmHg)" name="systolic" value={form.systolic} error={errors.systolic} required type="number" min={60} max={260} onChange={updateField} />
                <Field label="PA diastólica (mmHg)" name="diastolic" value={form.diastolic} error={errors.diastolic} required type="number" min={30} max={160} onChange={updateField} />
                <Field label="FC (lpm)" name="heartRate" value={form.heartRate} error={errors.heartRate} required type="number" min={30} max={220} onChange={updateField} />
                <Field label="FR (rpm)" name="respiratoryRate" value={form.respiratoryRate} error={errors.respiratoryRate} required type="number" min={6} max={60} onChange={updateField} />
                <Field label="SpO₂ (%)" name="spo2" value={form.spo2} error={errors.spo2} required type="number" min={50} max={100} onChange={updateField} />
                <Field label="Temperatura (°C)" name="temperature" value={form.temperature} error={errors.temperature} required type="number" min={32} max={43} step={0.1} onChange={updateField} />
                <Field label="Peso (kg)" name="weight" value={form.weight} error={errors.weight} required type="number" min={25} max={300} step={0.1} onChange={updateField} />
                <Field label="Talla (cm)" name="height" value={form.height} error={errors.height} required type="number" min={100} max={220} step={0.1} onChange={updateField} />
                <div className="field full">
                  <div className="checkbox-card">
                    <input
                      checked={form.consent}
                      id="consent"
                      onChange={(event) => updateField("consent", event.target.checked)}
                      type="checkbox"
                    />
                    <div>
                      <strong>Consentimiento para registro y tratamiento de datos clínicos</strong>
                      <p>Confirmo que el paciente o su representante fue informado y autorizó el registro de esta historia clínica.</p>
                      {errors.consent && <div className="field-error">{errors.consent}</div>}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="form-footer">
            <button className="ghost-button" onClick={closeAndReset} type="button">
              Cancelar
            </button>
            <div className="form-footer-right">
              {currentStep > 0 && (
                <button className="secondary-button" onClick={() => setCurrentStep((current) => current - 1)} type="button">
                  Anterior
                </button>
              )}
              {currentStep < steps.length - 1 ? (
                <button className="primary-button" onClick={nextStep} type="button">
                  Continuar <span aria-hidden="true">→</span>
                </button>
              ) : (
                <button className="primary-button" disabled={submitting} type="submit">
                  {submitting ? "Guardando…" : "Guardar historia clínica"}
                </button>
              )}
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
