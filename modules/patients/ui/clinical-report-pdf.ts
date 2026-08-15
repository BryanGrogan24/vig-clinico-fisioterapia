import { calculateAge, type ModuleResult, type PatientRecord } from "../domain/patient";

type PdfLine = {
  text: string;
  size?: number;
  bold?: boolean;
  gapAfter?: number;
  pageBreakBefore?: boolean;
};

export type ClinicalReportMode = "summary" | "complete";
export type ClinicalReportFile = { blob: Blob; fileName: string };

const moduleNames: Record<string, string> = {
  history: "Historia clínica",
  scales: "Escalas geriátricas y pruebas funcionales",
  nutrition: "Valoración nutricional",
  metabolism: "Metabolismo basal y gasto energético",
  hydration: "Hidratación y balance hídrico",
  mets: "Ejercicio terapéutico y METs",
  energy: "Consumo y balance energético",
  grip: "Fuerza de agarre",
  frailty: "Clasificación de fragilidad",
  report: "Informe final",
};

const fieldLabels: Record<string, string> = {
  sexAtBirth: "sexo",
  age: "edad",
  weight: "peso",
  height: "talla",
  calf: "perímetro de pantorrilla",
  condition: "condición clínica",
  formula: "fórmula",
  bmi: "IMC",
  calories: "requerimiento calórico",
  protein: "requerimiento proteico",
  muscleRisk: "riesgo muscular/nutricional",
  basal: "metabolismo basal",
  total: "gasto energético total",
  activity: "factor de actividad",
  stress: "factor de estrés",
  intake: "ingesta",
  output: "egreso",
  objective: "objetivo hídrico",
  balance: "balance",
  coverage: "cobertura",
  activityId: "actividad del catálogo",
  exercise: "ejercicio",
  met: "intensidad",
  minutes: "duración",
  intensity: "clasificación de intensidad",
  caloriesBurned: "consumo de la actividad",
  consumed: "consumo diario",
  required: "requerimiento diario",
  percentage: "porcentaje consumido",
  difference: "diferencia",
  status: "estado",
  rightBest: "mejor valor derecho",
  leftBest: "mejor valor izquierdo",
  best: "mejor valor global",
  threshold: "punto de corte",
  classification: "clasificación",
  score: "puntuación",
};

const fieldUnits: Record<string, string> = {
  weight: " kg",
  height: " cm",
  calf: " cm",
  bmi: " kg/m2",
  calories: " kcal/día",
  protein: " g/día",
  basal: " kcal/día",
  total: " kcal/día",
  intake: " mL/día",
  output: " mL/día",
  objective: " mL/día",
  balance: " mL",
  coverage: "%",
  met: " MET",
  minutes: " min",
  caloriesBurned: " kcal",
  consumed: " kcal/día",
  required: " kcal/día",
  percentage: "%",
  difference: " kcal",
  rightBest: " kg",
  leftBest: " kg",
  best: " kg",
  threshold: " kg",
};

const testNames: Record<string, string> = {
  tug: "Timed Up and Go",
  "five-chair": "Cinco levantadas de silla",
  "six-minute": "Prueba de marcha de seis minutos",
  "gait-speed": "Velocidad de marcha en 4 metros",
};

const testUnits: Record<string, string> = {
  tug: "s",
  "five-chair": "s",
  "six-minute": "m",
  "gait-speed": "s",
};

function printable(value: string) {
  return value
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, "-")
    .replace(/₂/g, "2")
    .replace(/°/g, " grados ")
    .replace(/[^\u0000-\u00ff]/g, "");
}

function pdfEscape(value: string) {
  return printable(value).replace(/([\\()])/g, "\\$1");
}

function wrap(text: string, maxCharacters: number) {
  const words = printable(text).trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxCharacters && current) {
      lines.push(current);
      current = word;
    } else current = candidate;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

function latin1Bytes(value: string) {
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) bytes[index] = value.charCodeAt(index) & 0xff;
  return bytes;
}

function createPdf(lines: PdfLine[]) {
  const pages: string[][] = [[]];
  let y = 792;
  const addPage = () => {
    if (pages.at(-1)!.length) pages.push([]);
    y = 792;
  };

  for (const line of lines) {
    if (line.pageBreakBefore) addPage();
    const size = line.size ?? 10;
    const leading = size * 1.38;
    const maxCharacters = Math.max(48, Math.floor(102 * (10 / size)));
    for (const wrapped of wrap(line.text, maxCharacters)) {
      if (y < 56) addPage();
      const font = line.bold ? "F2" : "F1";
      pages.at(-1)!.push(`BT /${font} ${size} Tf 46 ${y.toFixed(1)} Td (${pdfEscape(wrapped)}) Tj ET`);
      y -= leading;
    }
    y -= line.gapAfter ?? 3;
  }

  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  const pageObjectNumbers: number[] = [];
  pages.forEach((commands, index) => {
    const pageNumber = 5 + index * 2;
    const contentNumber = pageNumber + 1;
    pageObjectNumbers.push(pageNumber);
    const footer = `BT /F1 8 Tf 46 30 Td (VIG Clinico - Informe fisioterapeutico) Tj ET BT /F1 8 Tf 505 30 Td (Pagina ${index + 1}/${pages.length}) Tj ET`;
    const stream = `${commands.join("\n")}\n${footer}`;
    objects[pageNumber - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentNumber} 0 R >>`;
    objects[contentNumber - 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });
  objects[1] = `<< /Type /Pages /Kids [${pageObjectNumbers.map((number) => `${number} 0 R`).join(" ")}] /Count ${pages.length} >>`;

  let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets[index + 1] = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return latin1Bytes(pdf);
}

function present(value: unknown) {
  if (value === null || value === undefined || value === "") return "No registrado";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  return String(value);
}

function section(title: string, pageBreakBefore = false): PdfLine {
  return { text: title, size: 13, bold: true, gapAfter: 6, pageBreakBefore };
}

function compactModuleData(module: ModuleResult): PdfLine[] {
  const data = module.data;
  if (module.moduleKey === "scales") {
    const lines: PdfLine[] = [];
    const completed = Array.isArray(data.completed) ? data.completed : [];
    for (const item of completed) {
      if (!item || typeof item !== "object") continue;
      const result = item as Record<string, unknown>;
      lines.push({
        text: `- ${present(result.name)}: ${present(result.score)}/${present(result.maximum)}. ${present(result.interpretation)}`,
        size: 8,
        gapAfter: 1,
      });
    }
    const tests = data.testValues && typeof data.testValues === "object"
      ? data.testValues as Record<string, unknown>
      : {};
    for (const [key, value] of Object.entries(tests)) {
      if (typeof value !== "number") continue;
      lines.push({ text: `- ${testNames[key] ?? key}: ${value} ${testUnits[key] ?? ""}`, size: 8, gapAfter: 1 });
    }
    return lines.length ? lines : [{ text: "Sin escalas completas o pruebas registradas.", size: 8 }];
  }

  if (module.moduleKey === "grip") {
    const values = Array.isArray(data.values) ? data.values : [];
    return [
      { text: `Intentos mano derecha: ${values.slice(0, 5).map((value) => `${present(value)} kg`).join(" | ") || "No registrados"}`, size: 8, gapAfter: 1 },
      { text: `Intentos mano izquierda: ${values.slice(5, 10).map((value) => `${present(value)} kg`).join(" | ") || "No registrados"}`, size: 8, gapAfter: 1 },
      { text: `Mejor derecha: ${present(data.rightBest)} kg | Mejor izquierda: ${present(data.leftBest)} kg | Punto de corte: ${present(data.threshold)} kg`, size: 8 },
    ];
  }

  if (module.moduleKey === "frailty") {
    const criteriaNames = ["Pérdida de peso", "Agotamiento", "Baja actividad", "Lentitud", "Debilidad"];
    const criteria = Array.isArray(data.criteria) ? data.criteria : [];
    return [
      { text: criteriaNames.map((name, index) => `${name}: ${criteria[index] ? "presente" : "ausente"}`).join(" | "), size: 8 },
    ];
  }

  const details = Object.entries(data)
    .filter(([key, value]) => !["responses", "testValues", "completed", "values", "criteria"].includes(key) && typeof value !== "object")
    .map(([key, value]) => `${fieldLabels[key] ?? key}: ${present(value)}${typeof value === "number" ? (fieldUnits[key] ?? "") : ""}`);
  return details.length
    ? [{ text: details.join(" | "), size: 8 }]
    : [{ text: "Sin datos numéricos adicionales.", size: 8 }];
}

function moduleBlock(module: ModuleResult): PdfLine[] {
  return [
    { text: moduleNames[module.moduleKey] ?? module.moduleKey, size: 11, bold: true, gapAfter: 2 },
    { text: `Resultado: ${module.scoreText}`, size: 9, bold: true, gapAfter: 1 },
    { text: `Interpretación: ${module.interpretation}`, size: 8, gapAfter: 1 },
    ...compactModuleData(module),
    { text: `Recomendación: ${module.recommendation}`, size: 8, gapAfter: 8 },
  ];
}

function reportHeader(patient: PatientRecord, subtitle: string): PdfLine[] {
  const age = calculateAge(patient.birthDate) ?? 0;
  return [
    { text: "VIG CLINICO", size: 11, bold: true, gapAfter: 2 },
    { text: "Valoración Integral Geriátrica", size: 20, bold: true, gapAfter: 2 },
    { text: subtitle, size: 10, gapAfter: 16 },
    { text: `${patient.firstNames} ${patient.lastNames}`, size: 17, bold: true },
    { text: `${patient.patientCode} | Identificación: ${patient.nationalId} | ${age} años | Fecha: ${new Date().toLocaleDateString("es-EC")}`, size: 9, gapAfter: 13 },
  ];
}

function summaryReportLines(
  patient: PatientRecord,
  findings: string[],
  recommendations: string[],
  professional: string,
  license: string,
): PdfLine[] {
  const age = calculateAge(patient.birthDate) ?? 0;
  return [
    ...reportHeader(patient, "Informe fisioterapéutico resumido"),
    section("Perfil e historia clínica"),
    { text: `Se realizó la Valoración Integral Geriátrica de ${patient.firstNames} ${patient.lastNames}, paciente de ${age} años, quien consulta por ${patient.reasonForConsult.toLowerCase()}. ${patient.medicalBackground.diagnoses ? `En el expediente constan los siguientes diagnósticos o antecedentes relevantes: ${patient.medicalBackground.diagnoses}.` : "No se registraron diagnósticos médicos adicionales."} ${patient.functionalGoals ? `El objetivo funcional expresado es ${patient.functionalGoals.toLowerCase()}.` : "El objetivo funcional específico permanece pendiente."} ${patient.fallHistory.fallsLastYear > 0 ? `Durante el último año se reportaron ${patient.fallHistory.fallsLastYear} caída(s).` : "No se reportaron caídas durante el último año."}`, gapAfter: 12 },
    section("Síntesis de la valoración funcional"),
    { text: findings.length ? `Los módulos completados muestran los siguientes hallazgos: ${findings.join(" ")}` : "Todavía no se han guardado resultados suficientes para construir una síntesis funcional.", gapAfter: 12 },
    section("Conclusiones y recomendaciones"),
    { text: recommendations.length ? `De acuerdo con los hallazgos registrados y sujeto a confirmación profesional, se recomienda: ${recommendations.join(" ")}` : "Las conclusiones y recomendaciones se generarán cuando se completen los módulos clínicos.", gapAfter: 25 },
    { text: `Profesional responsable: ${professional || "____________________________"}`, bold: true },
    { text: `Registro profesional: ${license || "____________________________"}` },
    { text: "Firma y sello: _________________________________________________", gapAfter: 18 },
    { text: "Documento de apoyo a la decisión clínica. Los cálculos y clasificaciones requieren confirmación profesional y no constituyen un diagnóstico médico autónomo.", size: 8 },
  ];
}

function completeReportLines(
  patient: PatientRecord,
  findings: string[],
  recommendations: string[],
  professional: string,
  license: string,
): PdfLine[] {
  const clinicalModules = patient.modules.filter((item) => !["history", "report"].includes(item.moduleKey));
  const firstModules = clinicalModules.filter((item) => ["scales", "nutrition", "metabolism"].includes(item.moduleKey));
  const secondModules = clinicalModules.filter((item) => ["hydration", "mets", "energy", "grip", "frailty"].includes(item.moduleKey));

  return [
    ...reportHeader(patient, "Informe fisioterapéutico completo"),
    section("1. Identificación y datos demográficos"),
    { text: `Nacimiento: ${present(patient.birthDate)} | Sexo: ${present(patient.sexAtBirth)} | Identidad de género: ${present(patient.genderIdentity)} | Estado civil: ${present(patient.maritalStatus)}`, size: 9 },
    { text: `Escolaridad: ${present(patient.education)} | Ocupación: ${present(patient.occupation)} | Ciudad: ${present(patient.city)}`, size: 9 },
    { text: `Teléfono: ${present(patient.phone)} | Correo: ${present(patient.email)} | Dirección: ${present(patient.address)}`, size: 9, gapAfter: 8 },
    section("2. Red de apoyo"),
    { text: `Contacto de emergencia: ${present(patient.emergencyContact.name)} | Relación: ${present(patient.emergencyContact.relationship)} | Teléfono: ${present(patient.emergencyContact.phone)}`, size: 9 },
    { text: `Cuidador: ${present(patient.caregiver.name)} | Teléfono: ${present(patient.caregiver.phone)}`, size: 9, gapAfter: 8 },
    section("3. Historia clínica y motivo de consulta"),
    { text: `Motivo: ${present(patient.reasonForConsult)} | Remisión: ${present(patient.referralSource)} | Dolor: ${patient.painScale}/10`, size: 9 },
    { text: `Objetivos funcionales: ${present(patient.functionalGoals)}`, size: 9 },
    { text: `Diagnósticos: ${present(patient.medicalBackground.diagnoses)} | Comorbilidades: ${present(patient.medicalBackground.comorbidities)}`, size: 9 },
    { text: `Alergias: ${present(patient.medicalBackground.allergies)} | Medicamentos: ${present(patient.medicalBackground.medications)}`, size: 9 },
    { text: `Cirugías/hospitalizaciones: ${present(patient.medicalBackground.surgicalHistory)} | Ayudas: ${present(patient.medicalBackground.mobilityAids)}`, size: 9, gapAfter: 8 },
    section("4. Caídas y constantes vitales"),
    { text: `Caídas último año: ${patient.fallHistory.fallsLastYear} | Última caída: ${present(patient.fallHistory.lastFallDate)} | Temor a caer: ${present(patient.fallHistory.fearOfFalling)} | Contexto: ${present(patient.fallHistory.context)}`, size: 9 },
    { text: `PA: ${patient.vitalSigns.systolic}/${patient.vitalSigns.diastolic} mmHg | FC: ${patient.vitalSigns.heartRate} lpm | FR: ${patient.vitalSigns.respiratoryRate} rpm | SpO2: ${patient.vitalSigns.spo2}% | Temp.: ${patient.vitalSigns.temperature} °C | Peso: ${patient.vitalSigns.weight} kg | Talla: ${patient.vitalSigns.height} cm`, size: 9 },

    section("5. Escalas, nutrición y metabolismo", true),
    ...(firstModules.length ? firstModules.flatMap(moduleBlock) : [{ text: "Estos módulos todavía no cuentan con resultados guardados.", size: 9 }]),

    section("6. Desempeño físico y riesgos clínicos", true),
    ...(secondModules.length ? secondModules.flatMap(moduleBlock) : [{ text: "Estos módulos todavía no cuentan con resultados guardados.", size: 9 }]),

    section("7. Integración fisioterapéutica", true),
    { text: "Síntesis funcional consolidada", size: 11, bold: true },
    { text: findings.length ? findings.join(" ") : "No existen hallazgos suficientes para consolidar la valoración.", size: 9, gapAfter: 12 },
    { text: "Conclusiones y recomendaciones personalizadas", size: 11, bold: true },
    { text: recommendations.length ? recommendations.join(" ") : "Las recomendaciones se completarán al guardar los módulos clínicos.", size: 9, gapAfter: 18 },
    { text: `Profesional responsable: ${professional || "____________________________"}`, bold: true },
    { text: `Registro profesional: ${license || "____________________________"}` },
    { text: "Firma y sello: _________________________________________________", gapAfter: 18 },
    { text: "Documento de apoyo a la decisión clínica. Los datos, cálculos y clasificaciones requieren revisión y confirmación del profesional responsable.", size: 8 },
  ];
}

export function createClinicalReportFile(
  patient: PatientRecord,
  findings: string[],
  recommendations: string[],
  professional: string,
  license: string,
  mode: ClinicalReportMode = "summary",
): ClinicalReportFile {
  const lines = mode === "complete"
    ? completeReportLines(patient, findings, recommendations, professional, license)
    : summaryReportLines(patient, findings, recommendations, professional, license);
  const safeName = `${patient.firstNames}-${patient.lastNames}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-]+/g, "-");
  return {
    blob: new Blob([createPdf(lines)], { type: "application/pdf" }),
    fileName: `Informe-VIG-${mode === "complete" ? "Completo" : "Resumen"}-${safeName}.pdf`,
  };
}

export function downloadClinicalReport(
  patient: PatientRecord,
  findings: string[],
  recommendations: string[],
  professional: string,
  license: string,
  mode: ClinicalReportMode = "summary",
) {
  const report = createClinicalReportFile(patient, findings, recommendations, professional, license, mode);
  const url = URL.createObjectURL(report.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = report.fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
