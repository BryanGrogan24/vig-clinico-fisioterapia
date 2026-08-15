import type {
  ModuleKey,
  ModuleResult,
  PatientInput,
  PatientRecord,
  PatientSummary,
} from "@/modules/patients/domain/patient";
import { supabaseRest } from "@/server/supabase-http";

type PatientRow = {
  id: string;
  patient_code: string;
  national_id: string;
  first_names: string;
  last_names: string;
  birth_date: string;
  sex_at_birth: string;
  gender_identity: string;
  marital_status: string;
  education: string;
  occupation: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  emergency_contact: PatientRecord["emergencyContact"];
  caregiver: PatientRecord["caregiver"];
  medical_background: PatientRecord["medicalBackground"];
  reason_for_consult: string;
  referral_source: string;
  pain_scale: number;
  functional_goals: string;
  fall_history: PatientRecord["fallHistory"];
  vital_signs: PatientRecord["vitalSigns"];
  created_at: string;
};

type ModuleRow = {
  module_key: ModuleKey;
  data: Record<string, unknown>;
  score_text: string;
  interpretation: string;
  recommendation: string;
  updated_at: string;
};

type ModuleDashboardRow = Pick<ModuleRow, "module_key" | "interpretation" | "updated_at"> & {
  patient_id: string;
};

const summaryColumns = [
  "id",
  "patient_code",
  "national_id",
  "first_names",
  "last_names",
  "birth_date",
  "sex_at_birth",
  "reason_for_consult",
  "created_at",
].join(",");

const recordColumns = [
  summaryColumns,
  "gender_identity",
  "marital_status",
  "education",
  "occupation",
  "phone",
  "email",
  "address",
  "city",
  "emergency_contact",
  "caregiver",
  "medical_background",
  "referral_source",
  "pain_scale",
  "functional_goals",
  "fall_history",
  "vital_signs",
].join(",");

function patientCode(id: string) {
  return `VIG-${new Date().getFullYear()}-${id.replaceAll("-", "").slice(0, 6).toUpperCase()}`;
}

function toSummary(row: PatientRow): PatientSummary {
  return {
    id: row.id,
    patientCode: row.patient_code,
    nationalId: row.national_id,
    firstNames: row.first_names,
    lastNames: row.last_names,
    birthDate: row.birth_date,
    sexAtBirth: row.sex_at_birth,
    reasonForConsult: row.reason_for_consult,
    createdAt: row.created_at,
    moduleCount: 0,
    completedModules: [],
    risks: [],
    lastAssessmentAt: row.created_at,
  };
}

function dashboardRisks(rows: ModuleDashboardRow[]) {
  const risks = new Set<string>();
  for (const row of rows) {
    const text = row.interpretation
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (row.module_key === "scales" && text.includes("riesgo") && text.includes("caida")) risks.add("Riesgo de caída");
    if (row.module_key === "grip" && /(dinapenia|fuerza muscular reducida|fuerza reducida)/.test(text)) risks.add("Dinapenia");
    if (row.module_key === "nutrition" && /(riesgo|malnutricion|bajo peso)/.test(text)) risks.add("Riesgo nutricional");
    if (row.module_key === "frailty" && /(pre-fragil|fragil)/.test(text)) risks.add("Fragilidad");
  }
  return [...risks];
}

export async function listPatients(
  accessToken: string,
): Promise<PatientSummary[]> {
  const [rows, moduleRows] = await Promise.all([
    supabaseRest<PatientRow[]>(
      accessToken,
      `patients?select=${summaryColumns}&deleted_at=is.null&order=created_at.desc&limit=100`,
    ),
    supabaseRest<ModuleDashboardRow[]>(
      accessToken,
      "module_results?select=patient_id,module_key,interpretation,updated_at&order=updated_at.desc&limit=2000",
    ),
  ]);
  const modulesByPatient = new Map<string, ModuleDashboardRow[]>();
  for (const moduleRow of moduleRows) {
    const current = modulesByPatient.get(moduleRow.patient_id) ?? [];
    current.push(moduleRow);
    modulesByPatient.set(moduleRow.patient_id, current);
  }
  return rows.map((row) => {
    const summary = toSummary(row);
    const patientModules = modulesByPatient.get(row.id) ?? [];
    const completedModules = [...new Set(patientModules.map((item) => item.module_key))];
    return {
      ...summary,
      moduleCount: completedModules.length,
      completedModules,
      risks: dashboardRisks(patientModules),
      lastAssessmentAt: patientModules[0]?.updated_at ?? row.created_at,
    };
  });
}

export async function insertPatient(
  accessToken: string,
  input: PatientInput,
): Promise<PatientSummary> {
  const id = crypto.randomUUID();
  const rows = await supabaseRest<PatientRow[]>(accessToken, "patients", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id,
      patient_code: patientCode(id),
      national_id: input.nationalId.trim(),
      first_names: input.firstNames.trim(),
      last_names: input.lastNames.trim(),
      birth_date: input.birthDate,
      sex_at_birth: input.sexAtBirth,
      gender_identity: input.genderIdentity.trim(),
      marital_status: input.maritalStatus,
      education: input.education,
      occupation: input.occupation.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      address: input.address.trim(),
      city: input.city.trim(),
      emergency_contact: {
        name: input.emergencyName.trim(),
        relationship: input.emergencyRelationship.trim(),
        phone: input.emergencyPhone.trim(),
      },
      caregiver: {
        name: input.caregiverName.trim(),
        phone: input.caregiverPhone.trim(),
      },
      medical_background: {
        diagnoses: input.medicalDiagnoses.trim(),
        comorbidities: input.comorbidities.trim(),
        allergies: input.allergies.trim(),
        medications: input.medications.trim(),
        surgicalHistory: input.surgicalHistory.trim(),
        mobilityAids: input.mobilityAids.trim(),
      },
      reason_for_consult: input.reasonForConsult.trim(),
      referral_source: input.referralSource.trim(),
      pain_scale: Number(input.painScale),
      functional_goals: input.functionalGoals.trim(),
      fall_history: {
        fallsLastYear: Number(input.fallsLastYear),
        lastFallDate: input.lastFallDate,
        context: input.fallContext.trim(),
        fearOfFalling: input.fearOfFalling,
      },
      vital_signs: {
        systolic: Number(input.systolic),
        diastolic: Number(input.diastolic),
        heartRate: Number(input.heartRate),
        respiratoryRate: Number(input.respiratoryRate),
        spo2: Number(input.spo2),
        temperature: Number(input.temperature),
        weight: Number(input.weight),
        height: Number(input.height),
      },
      consent: input.consent,
    }),
  });
  if (!rows[0]) throw new Error("Supabase no devolvió el paciente registrado.");
  return toSummary(rows[0]);
}

async function ensureAssessment(accessToken: string, patientId: string) {
  const current = await supabaseRest<Array<{ id: string }>>(
    accessToken,
    `assessment_sessions?select=id&patient_id=eq.${encodeURIComponent(patientId)}&status=eq.draft&order=started_at.desc&limit=1`,
  );
  if (current[0]) return current[0].id;

  const created = await supabaseRest<Array<{ id: string }>>(
    accessToken,
    "assessment_sessions",
    {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ patient_id: patientId }),
    },
  );
  if (!created[0]) throw new Error("No se pudo iniciar la valoración.");
  return created[0].id;
}

export async function getPatientRecord(
  accessToken: string,
  patientId: string,
): Promise<PatientRecord | null> {
  const rows = await supabaseRest<PatientRow[]>(
    accessToken,
    `patients?select=${recordColumns}&id=eq.${encodeURIComponent(patientId)}&deleted_at=is.null&limit=1`,
  );
  const row = rows[0];
  if (!row) return null;

  const assessmentId = await ensureAssessment(accessToken, patientId);
  const modules = await supabaseRest<ModuleRow[]>(
    accessToken,
    `module_results?select=module_key,data,score_text,interpretation,recommendation,updated_at&assessment_id=eq.${encodeURIComponent(assessmentId)}&order=updated_at.asc`,
  );

  return {
    ...toSummary(row),
    genderIdentity: row.gender_identity,
    maritalStatus: row.marital_status,
    education: row.education,
    occupation: row.occupation,
    phone: row.phone,
    email: row.email,
    address: row.address,
    city: row.city,
    emergencyContact: row.emergency_contact,
    caregiver: row.caregiver,
    medicalBackground: row.medical_background,
    referralSource: row.referral_source,
    painScale: row.pain_scale,
    functionalGoals: row.functional_goals,
    fallHistory: row.fall_history,
    vitalSigns: row.vital_signs,
    assessmentId,
    modules: modules.map(
      (module): ModuleResult => ({
        moduleKey: module.module_key,
        data: module.data,
        scoreText: module.score_text,
        interpretation: module.interpretation,
        recommendation: module.recommendation,
        updatedAt: module.updated_at,
      }),
    ),
  };
}

export async function saveModuleResult(
  accessToken: string,
  patientId: string,
  moduleKey: ModuleKey,
  input: Omit<ModuleResult, "moduleKey" | "updatedAt">,
) {
  const assessmentId = await ensureAssessment(accessToken, patientId);
  await supabaseRest(
    accessToken,
    "module_results?on_conflict=assessment_id,module_key",
    {
      method: "POST",
      headers: {
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        assessment_id: assessmentId,
        patient_id: patientId,
        module_key: moduleKey,
        data: input.data,
        score_text: input.scoreText,
        interpretation: input.interpretation,
        recommendation: input.recommendation,
      }),
    },
  );
  return getPatientRecord(accessToken, patientId);
}

export async function deletePatient(
  accessToken: string,
  patientId: string,
) {
  const rows = await supabaseRest<Array<{ id: string }>>(
    accessToken,
    `patients?id=eq.${encodeURIComponent(patientId)}&deleted_at=is.null`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ deleted_at: new Date().toISOString() }),
    },
  );
  return rows.length > 0;
}
