export const sexOptions = ["Femenino", "Masculino", "Intersexual", "No especifica"] as const;

export type PatientInput = {
  nationalId: string;
  firstNames: string;
  lastNames: string;
  birthDate: string;
  sexAtBirth: string;
  genderIdentity: string;
  maritalStatus: string;
  education: string;
  occupation: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
  caregiverName: string;
  caregiverPhone: string;
  medicalDiagnoses: string;
  comorbidities: string;
  allergies: string;
  medications: string;
  surgicalHistory: string;
  mobilityAids: string;
  reasonForConsult: string;
  referralSource: string;
  painScale: string;
  functionalGoals: string;
  fallsLastYear: string;
  lastFallDate: string;
  fallContext: string;
  fearOfFalling: string;
  systolic: string;
  diastolic: string;
  heartRate: string;
  respiratoryRate: string;
  spo2: string;
  temperature: string;
  weight: string;
  height: string;
  consent: boolean;
};

export type PatientSummary = {
  id: string;
  patientCode: string;
  nationalId: string;
  firstNames: string;
  lastNames: string;
  birthDate: string;
  sexAtBirth: string;
  reasonForConsult: string;
  createdAt: string;
  moduleCount: number;
  completedModules: ModuleKey[];
  risks: string[];
  lastAssessmentAt: string;
};

export type PatientRecord = PatientSummary & {
  genderIdentity: string;
  maritalStatus: string;
  education: string;
  occupation: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  emergencyContact: { name: string; relationship: string; phone: string };
  caregiver: { name: string; phone: string };
  medicalBackground: {
    diagnoses: string;
    comorbidities: string;
    allergies: string;
    medications: string;
    surgicalHistory: string;
    mobilityAids: string;
  };
  referralSource: string;
  painScale: number;
  functionalGoals: string;
  fallHistory: {
    fallsLastYear: number;
    lastFallDate: string;
    context: string;
    fearOfFalling: string;
  };
  vitalSigns: {
    systolic: number;
    diastolic: number;
    heartRate: number;
    respiratoryRate: number;
    spo2: number;
    temperature: number;
    weight: number;
    height: number;
  };
  assessmentId: string;
  modules: ModuleResult[];
};

export const moduleKeys = [
  "history",
  "scales",
  "nutrition",
  "metabolism",
  "hydration",
  "mets",
  "energy",
  "grip",
  "frailty",
  "report",
] as const;

export type ModuleKey = (typeof moduleKeys)[number];

export type ModuleResult = {
  moduleKey: ModuleKey;
  data: Record<string, unknown>;
  scoreText: string;
  interpretation: string;
  recommendation: string;
  updatedAt: string;
};

export type FieldErrors = Partial<Record<keyof PatientInput, string>>;

export const emptyPatient: PatientInput = {
  nationalId: "",
  firstNames: "",
  lastNames: "",
  birthDate: "",
  sexAtBirth: "",
  genderIdentity: "",
  maritalStatus: "",
  education: "",
  occupation: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  emergencyName: "",
  emergencyRelationship: "",
  emergencyPhone: "",
  caregiverName: "",
  caregiverPhone: "",
  medicalDiagnoses: "",
  comorbidities: "",
  allergies: "",
  medications: "",
  surgicalHistory: "",
  mobilityAids: "",
  reasonForConsult: "",
  referralSource: "",
  painScale: "0",
  functionalGoals: "",
  fallsLastYear: "0",
  lastFallDate: "",
  fallContext: "",
  fearOfFalling: "",
  systolic: "",
  diastolic: "",
  heartRate: "",
  respiratoryRate: "",
  spo2: "",
  temperature: "",
  weight: "",
  height: "",
  consent: false,
};

const required: Array<keyof PatientInput> = [
  "nationalId",
  "firstNames",
  "lastNames",
  "birthDate",
  "sexAtBirth",
  "phone",
  "emergencyName",
  "emergencyPhone",
  "reasonForConsult",
  "fallsLastYear",
  "systolic",
  "diastolic",
  "heartRate",
  "respiratoryRate",
  "spo2",
  "temperature",
  "weight",
  "height",
];

const ranges: Partial<Record<keyof PatientInput, [number, number, string]>> = {
  painScale: [0, 10, "El dolor debe estar entre 0 y 10."],
  fallsLastYear: [0, 50, "Registra un número de caídas entre 0 y 50."],
  systolic: [60, 260, "La presión sistólica debe estar entre 60 y 260 mmHg."],
  diastolic: [30, 160, "La presión diastólica debe estar entre 30 y 160 mmHg."],
  heartRate: [30, 220, "La frecuencia cardiaca debe estar entre 30 y 220 lpm."],
  respiratoryRate: [6, 60, "La frecuencia respiratoria debe estar entre 6 y 60 rpm."],
  spo2: [50, 100, "La saturación debe estar entre 50 y 100%."],
  temperature: [32, 43, "La temperatura debe estar entre 32 y 43 °C."],
  weight: [25, 300, "El peso debe estar entre 25 y 300 kg."],
  height: [100, 220, "La talla debe estar entre 100 y 220 cm."],
};

export function calculateAge(birthDate: string, today = new Date()): number | null {
  if (!birthDate) return null;
  const birth = new Date(`${birthDate}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return null;

  let age = today.getFullYear() - birth.getFullYear();
  const monthDifference = today.getMonth() - birth.getMonth();
  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birth.getDate())
  ) {
    age -= 1;
  }
  return age;
}

export function validatePatient(input: PatientInput): FieldErrors {
  const errors: FieldErrors = {};

  for (const field of required) {
    if (!String(input[field] ?? "").trim()) {
      errors[field] = "Este campo es obligatorio.";
    }
  }

  const age = calculateAge(input.birthDate);
  if (age !== null && (age < 60 || age > 120)) {
    errors.birthDate =
      age < 60
        ? "La V.I.G. está orientada a personas de 60 años o más."
        : "Verifica la fecha: la edad calculada supera 120 años.";
  }

  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    errors.email = "Ingresa un correo electrónico válido.";
  }

  if (input.phone && input.phone.replace(/\D/g, "").length < 7) {
    errors.phone = "Ingresa al menos 7 dígitos.";
  }

  if (
    input.emergencyPhone &&
    input.emergencyPhone.replace(/\D/g, "").length < 7
  ) {
    errors.emergencyPhone = "Ingresa al menos 7 dígitos.";
  }

  for (const [field, [minimum, maximum, message]] of Object.entries(ranges) as Array<
    [keyof PatientInput, [number, number, string]]
  >) {
    const rawValue = String(input[field] ?? "").trim();
    if (!rawValue) continue;
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      errors[field] = message;
    }
  }

  const systolic = Number(input.systolic);
  const diastolic = Number(input.diastolic);
  if (
    Number.isFinite(systolic) &&
    Number.isFinite(diastolic) &&
    systolic <= diastolic
  ) {
    errors.systolic = "La presión sistólica debe ser mayor que la diastólica.";
  }

  if (Number(input.fallsLastYear) > 0 && !input.fearOfFalling) {
    errors.fearOfFalling = "Indica si existe temor a caer.";
  }

  if (!input.consent) {
    errors.consent = "Se requiere confirmar el consentimiento antes de guardar.";
  }

  return errors;
}

export function hasErrors(errors: FieldErrors) {
  return Object.keys(errors).length > 0;
}
