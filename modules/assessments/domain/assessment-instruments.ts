export type InstrumentOption = {
  label: string;
  value: number;
};

export type InstrumentItem = {
  id: string;
  prompt: string;
  options: InstrumentOption[];
};

export type AssessmentInstrument = {
  id: string;
  name: string;
  shortName: string;
  domain: string;
  description: string;
  items: InstrumentItem[];
  interpretation: (score: number) => string;
  reference: string;
  referenceUrl: string;
  administrationNote?: string;
};

export type InstrumentResponses = Record<string, Record<string, number | undefined>>;

export type InstrumentResult = {
  score: number;
  maximum: number;
  answered: number;
  totalItems: number;
  complete: boolean;
  interpretation: string;
};

const binary = (positive = "Independiente") => [
  { label: "No / Dependiente", value: 0 },
  { label: positive, value: 1 },
];

const score04: InstrumentOption[] = [
  { label: "0 - No puede realizarlo", value: 0 },
  { label: "1 - Requiere ayuda importante", value: 1 },
  { label: "2 - Requiere ayuda o supervisión", value: 2 },
  { label: "3 - Realiza con limitación", value: 3 },
  { label: "4 - Realiza de forma independiente", value: 4 },
];

const yesNo = (yesScore: number, noScore: number): InstrumentOption[] => [
  { label: "Sí", value: yesScore },
  { label: "No", value: noScore },
];

export const assessmentInstruments: AssessmentInstrument[] = [
  {
    id: "barthel",
    name: "Índice de Barthel",
    shortName: "Barthel",
    domain: "Actividades básicas de la vida diaria",
    description: "Valora el grado de independencia en diez actividades básicas.",
    reference: "Mahoney FI, Barthel DW. Functional Evaluation: The Barthel Index. 1965.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/?term=Mahoney+Barthel+Functional+Evaluation+1965",
    interpretation: (score) =>
      score >= 100
        ? "Independencia funcional"
        : score >= 60
          ? "Dependencia leve"
          : score >= 40
            ? "Dependencia moderada"
            : score >= 20
              ? "Dependencia grave"
              : "Dependencia total",
    items: [
      { id: "feeding", prompt: "Alimentación", options: [{ label: "Dependiente", value: 0 }, { label: "Necesita ayuda", value: 5 }, { label: "Independiente", value: 10 }] },
      { id: "bathing", prompt: "Baño", options: [{ label: "Dependiente", value: 0 }, { label: "Independiente", value: 5 }] },
      { id: "grooming", prompt: "Aseo personal", options: [{ label: "Necesita ayuda", value: 0 }, { label: "Independiente", value: 5 }] },
      { id: "dressing", prompt: "Vestido", options: [{ label: "Dependiente", value: 0 }, { label: "Necesita ayuda", value: 5 }, { label: "Independiente", value: 10 }] },
      { id: "bowels", prompt: "Control intestinal", options: [{ label: "Incontinente", value: 0 }, { label: "Accidente ocasional", value: 5 }, { label: "Continente", value: 10 }] },
      { id: "bladder", prompt: "Control vesical", options: [{ label: "Incontinente", value: 0 }, { label: "Accidente ocasional", value: 5 }, { label: "Continente", value: 10 }] },
      { id: "toilet", prompt: "Uso del retrete", options: [{ label: "Dependiente", value: 0 }, { label: "Necesita alguna ayuda", value: 5 }, { label: "Independiente", value: 10 }] },
      { id: "transfers", prompt: "Traslado silla-cama", options: [{ label: "Incapaz", value: 0 }, { label: "Ayuda importante", value: 5 }, { label: "Ayuda mínima", value: 10 }, { label: "Independiente", value: 15 }] },
      { id: "mobility", prompt: "Movilidad en superficie llana", options: [{ label: "Inmóvil", value: 0 }, { label: "Independiente en silla de ruedas", value: 5 }, { label: "Camina con ayuda", value: 10 }, { label: "Independiente", value: 15 }] },
      { id: "stairs", prompt: "Subir y bajar escaleras", options: [{ label: "Incapaz", value: 0 }, { label: "Necesita ayuda", value: 5 }, { label: "Independiente", value: 10 }] },
    ],
  },
  {
    id: "katz",
    name: "Índice de Katz",
    shortName: "Katz",
    domain: "Actividades básicas de la vida diaria",
    description: "Registra independencia en seis funciones básicas.",
    reference: "Katz S et al. Studies of Illness in the Aged: The Index of ADL. 1963.",
    referenceUrl: "https://jamanetwork.com/journals/jama/article-abstract/666768",
    interpretation: (score) => score >= 6 ? "Independencia en AVD básicas" : score >= 3 ? "Dependencia moderada" : "Dependencia importante",
    items: ["Baño", "Vestido", "Uso del retrete", "Transferencias", "Continencia", "Alimentación"].map((prompt, index) => ({ id: `katz-${index}`, prompt, options: binary() })),
  },
  {
    id: "lawton",
    name: "Escala de Lawton y Brody",
    shortName: "Lawton-Brody",
    domain: "Actividades instrumentales de la vida diaria",
    description: "Explora la autonomía necesaria para vivir en la comunidad.",
    reference: "Lawton MP, Brody EM. Assessment of older people: self-maintaining and instrumental activities of daily living. 1969.",
    referenceUrl: "https://doi.org/10.1093/geront/9.3_Part_1.179",
    interpretation: (score) => score >= 8 ? "Independencia instrumental" : score >= 5 ? "Dependencia instrumental leve o moderada" : "Dependencia instrumental importante",
    administrationNote: "Utilizar una versión autorizada y adaptada culturalmente cuando lo exija la institución.",
    items: ["Uso del teléfono", "Compras", "Preparación de alimentos", "Cuidado de la casa", "Lavado de ropa", "Uso de transporte", "Manejo de medicación", "Manejo de finanzas"].map((prompt, index) => ({ id: `lawton-${index}`, prompt, options: binary("Independiente") })),
  },
  {
    id: "tinetti",
    name: "Evaluación de la movilidad de Tinetti (POMA)",
    shortName: "Tinetti",
    domain: "Equilibrio y marcha",
    description: "Evalúa equilibrio y características observables de la marcha.",
    reference: "Tinetti ME. Performance-Oriented Assessment of Mobility Problems in Elderly Patients. 1986.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/3944402/",
    interpretation: (score) => score < 19 ? "Alto riesgo de caídas" : score < 25 ? "Riesgo moderado de caídas" : "Riesgo bajo según puntuación registrada",
    administrationNote: "Aplicar con supervisión y medidas de seguridad para prevenir caídas.",
    items: [
      { id: "sit-balance", prompt: "Equilibrio sentado", options: [{ label: "Se inclina o desliza", value: 0 }, { label: "Estable", value: 1 }] },
      { id: "arise", prompt: "Levantarse de la silla", options: [{ label: "Incapaz", value: 0 }, { label: "Usa los brazos", value: 1 }, { label: "Sin usar los brazos", value: 2 }] },
      { id: "attempts", prompt: "Intentos para levantarse", options: [{ label: "Incapaz", value: 0 }, { label: "Más de un intento", value: 1 }, { label: "Un intento", value: 2 }] },
      { id: "immediate", prompt: "Equilibrio inmediato al ponerse de pie", options: [{ label: "Inestable", value: 0 }, { label: "Estable con apoyo", value: 1 }, { label: "Estable sin apoyo", value: 2 }] },
      { id: "standing", prompt: "Equilibrio de pie", options: [{ label: "Inestable", value: 0 }, { label: "Base amplia o apoyo", value: 1 }, { label: "Base estable sin apoyo", value: 2 }] },
      { id: "nudged", prompt: "Respuesta a un empujón suave", options: [{ label: "Pierde el equilibrio", value: 0 }, { label: "Se recupera con pasos o apoyo", value: 1 }, { label: "Estable", value: 2 }] },
      { id: "eyes", prompt: "De pie con ojos cerrados", options: [{ label: "Inestable", value: 0 }, { label: "Estable", value: 1 }] },
      { id: "turn", prompt: "Giro de 360 grados", options: [{ label: "Inestable", value: 0 }, { label: "Pasos discontinuos", value: 1 }, { label: "Pasos continuos y estable", value: 2 }] },
      { id: "sit-down", prompt: "Sentarse", options: [{ label: "Inseguro", value: 0 }, { label: "Usa brazos o movimiento brusco", value: 1 }, { label: "Seguro y controlado", value: 2 }] },
      { id: "gait-init", prompt: "Inicio de la marcha", options: binary("Sin vacilación") },
      { id: "right-length", prompt: "Longitud del paso derecho", options: binary("Sobrepasa el pie izquierdo") },
      { id: "right-height", prompt: "Altura del paso derecho", options: binary("El pie se separa del suelo") },
      { id: "left-length", prompt: "Longitud del paso izquierdo", options: binary("Sobrepasa el pie derecho") },
      { id: "left-height", prompt: "Altura del paso izquierdo", options: binary("El pie se separa del suelo") },
      { id: "symmetry", prompt: "Simetría de los pasos", options: binary("Simétricos") },
      { id: "continuity", prompt: "Continuidad de los pasos", options: binary("Continuos") },
      { id: "path", prompt: "Trayectoria", options: [{ label: "Desviación marcada", value: 0 }, { label: "Desviación leve o usa ayuda", value: 1 }, { label: "Recta sin ayuda", value: 2 }] },
      { id: "trunk", prompt: "Control del tronco", options: [{ label: "Balanceo marcado", value: 0 }, { label: "Flexión o usa ayuda", value: 1 }, { label: "Sin balanceo ni ayuda", value: 2 }] },
      { id: "stance", prompt: "Base de sustentación durante la marcha", options: binary("Talones casi se tocan") },
    ],
  },
  {
    id: "sppb",
    name: "Short Physical Performance Battery",
    shortName: "SPPB",
    domain: "Desempeño físico",
    description: "Integra equilibrio, velocidad de marcha y levantarse de la silla.",
    reference: "Guralnik JM et al. A Short Physical Performance Battery Assessing Lower Extremity Function. 1994.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/8126356/",
    interpretation: (score) => score <= 3 ? "Limitación severa" : score <= 6 ? "Limitación moderada" : score <= 9 ? "Limitación leve" : "Desempeño físico conservado",
    administrationNote: "Registre el subpuntaje 0–4 obtenido con el protocolo estandarizado de cada componente.",
    items: ["Equilibrio", "Velocidad de marcha", "Cinco levantadas de silla"].map((prompt, index) => ({ id: `sppb-${index}`, prompt, options: score04 })),
  },
  {
    id: "downton",
    name: "Índice de riesgo de caídas de Downton",
    shortName: "Downton",
    domain: "Riesgo de caídas",
    description: "Organiza antecedentes, medicación, déficits sensoriales, estado mental y marcha.",
    reference: "Downton JH. Falls in the Elderly. 1993.",
    referenceUrl: "https://search.worldcat.org/title/26973637",
    interpretation: (score) => score >= 3 ? "Riesgo elevado de caídas" : "Riesgo bajo según el índice",
    items: [
      { id: "previous-falls", prompt: "Caídas previas", options: yesNo(1, 0) },
      { id: "medications", prompt: "Grupos farmacológicos de riesgo presentes", options: [0, 1, 2, 3, 4].map((value) => ({ label: String(value), value })) },
      { id: "sensory", prompt: "Déficits sensoriales presentes", options: [0, 1, 2, 3].map((value) => ({ label: String(value), value })) },
      { id: "mental", prompt: "Estado mental desorientado", options: yesNo(1, 0) },
      { id: "gait", prompt: "Marcha", options: [{ label: "Normal", value: 0 }, { label: "Segura con ayuda", value: 1 }, { label: "Insegura", value: 2 }] },
    ],
  },
  {
    id: "mna-sf",
    name: "Mini Nutritional Assessment - Short Form",
    shortName: "MNA-SF",
    domain: "Nutrición",
    description: "Tamizaje breve de riesgo nutricional en personas mayores.",
    reference: "Rubenstein LZ et al. Developing the Short-Form Mini Nutritional Assessment. 2001.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/11382797/",
    interpretation: (score) => score <= 7 ? "Malnutrición" : score <= 11 ? "Riesgo de malnutrición" : "Estado nutricional normal",
    administrationNote: "Aplicar una versión oficial autorizada cuando sea requerida por la institución.",
    items: [
      { id: "food", prompt: "Disminución de la ingesta en los últimos tres meses", options: [{ label: "Severa", value: 0 }, { label: "Moderada", value: 1 }, { label: "Sin disminución", value: 2 }] },
      { id: "weight-loss", prompt: "Pérdida de peso en los últimos tres meses", options: [{ label: "Más de 3 kg", value: 0 }, { label: "No lo sabe", value: 1 }, { label: "Entre 1 y 3 kg", value: 2 }, { label: "Sin pérdida", value: 3 }] },
      { id: "mobility", prompt: "Movilidad", options: [{ label: "De cama a sillón", value: 0 }, { label: "Autonomía dentro del domicilio", value: 1 }, { label: "Sale del domicilio", value: 2 }] },
      { id: "acute", prompt: "Enfermedad aguda o estrés psicológico reciente", options: yesNo(0, 2) },
      { id: "neuro", prompt: "Problemas neuropsicológicos", options: [{ label: "Demencia o depresión grave", value: 0 }, { label: "Demencia leve", value: 1 }, { label: "Sin problemas", value: 2 }] },
      { id: "bmi", prompt: "Categoría de IMC registrada", options: [{ label: "Menor de 19", value: 0 }, { label: "19 a menor de 21", value: 1 }, { label: "21 a menor de 23", value: 2 }, { label: "23 o más", value: 3 }] },
    ],
  },
  {
    id: "yesavage",
    name: "Escala de Depresión Geriátrica de 15 ítems",
    shortName: "Yesavage GDS-15",
    domain: "Estado de ánimo",
    description: "Tamizaje de síntomas depresivos; no establece diagnóstico por sí solo.",
    reference: "Sheikh JI, Yesavage JA. Geriatric Depression Scale: recent evidence and development of a shorter version. 1986.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/?term=Sheikh+Yesavage+Geriatric+Depression+Scale+15",
    interpretation: (score) => score <= 4 ? "Sin indicios significativos" : score <= 8 ? "Síntomas depresivos leves; ampliar valoración" : score <= 11 ? "Síntomas moderados; requiere evaluación" : "Síntomas importantes; derivar para evaluación",
    items: [
      ["¿Está básicamente satisfecho/a con su vida?", 0, 1],
      ["¿Ha abandonado muchas actividades o intereses?", 1, 0],
      ["¿Siente que su vida está vacía?", 1, 0],
      ["¿Se aburre con frecuencia?", 1, 0],
      ["¿Está de buen ánimo la mayor parte del tiempo?", 0, 1],
      ["¿Teme que algo malo vaya a sucederle?", 1, 0],
      ["¿Se siente feliz la mayor parte del tiempo?", 0, 1],
      ["¿Se siente desamparado/a con frecuencia?", 1, 0],
      ["¿Prefiere quedarse en casa en vez de salir?", 1, 0],
      ["¿Considera que tiene más problemas de memoria que otras personas?", 1, 0],
      ["¿Cree que es maravilloso estar vivo/a?", 0, 1],
      ["¿Se siente inútil en su situación actual?", 1, 0],
      ["¿Se siente lleno/a de energía?", 0, 1],
      ["¿Siente que su situación no tiene esperanza?", 1, 0],
      ["¿Cree que la mayoría de las personas está mejor que usted?", 1, 0],
    ].map(([prompt, yesScore, noScore], index) => ({ id: `gds-${index}`, prompt: String(prompt), options: yesNo(Number(yesScore), Number(noScore)) })),
  },
  {
    id: "pfeiffer",
    name: "Cuestionario de Pfeiffer (SPMSQ)",
    shortName: "Pfeiffer",
    domain: "Cognición",
    description: "Tamizaje breve de orientación, memoria y cálculo.",
    reference: "Pfeiffer E. A Short Portable Mental Status Questionnaire. 1975.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/1159263/",
    interpretation: (score) => score <= 2 ? "Sin deterioro aparente" : score <= 4 ? "Deterioro leve" : score <= 7 ? "Deterioro moderado" : "Deterioro severo",
    administrationNote: "El puntaje representa errores. Considere el ajuste educativo indicado por la versión validada utilizada.",
    items: ["Fecha actual", "Día de la semana", "Lugar donde se encuentra", "Teléfono o dirección", "Edad", "Fecha de nacimiento", "Autoridad nacional actual", "Autoridad nacional anterior", "Apellido materno de la madre", "Restas seriadas de tres desde veinte"].map((prompt, index) => ({ id: `pfeiffer-${index}`, prompt, options: [{ label: "Correcto", value: 0 }, { label: "Incorrecto", value: 1 }] })),
  },
  {
    id: "sarc-f",
    name: "Cuestionario SARC-F",
    shortName: "SARC-F",
    domain: "Riesgo de sarcopenia",
    description: "Tamizaje de fuerza, asistencia para caminar, levantarse, escaleras y caídas.",
    reference: "Malmstrom TK, Morley JE. SARC-F: a simple questionnaire to rapidly diagnose sarcopenia. 2013.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/?term=Malmstrom+Morley+SARC-F+2013",
    interpretation: (score) => score >= 4 ? "Tamizaje positivo para riesgo de sarcopenia" : "Tamizaje sin señal de riesgo por SARC-F",
    items: ["Dificultad para levantar o cargar 4,5 kg", "Dificultad para caminar por una habitación", "Dificultad para levantarse de una silla o cama", "Dificultad para subir diez escalones", "Número de caídas en el último año"].map((prompt, index) => ({ id: `sarcf-${index}`, prompt, options: [{ label: "Ninguna", value: 0 }, { label: "Alguna", value: 1 }, { label: "Mucha / incapaz", value: 2 }] })),
  },
  {
    id: "berg",
    name: "Escala de Equilibrio de Berg",
    shortName: "Berg",
    domain: "Equilibrio funcional",
    description: "Registra el desempeño en catorce tareas de equilibrio estático y dinámico.",
    reference: "Berg KO et al. Measuring balance in the elderly: validation of an instrument. 1992.",
    referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/1468055/",
    interpretation: (score) => score <= 20 ? "Alteración importante del equilibrio" : score <= 40 ? "Alteración moderada del equilibrio" : "Mejor desempeño de equilibrio; integrar con historia de caídas",
    administrationNote: "Seleccione el subpuntaje 0–4 según el manual estandarizado; no sustituye la observación clínica.",
    items: ["Sentarse a ponerse de pie", "Permanecer de pie sin apoyo", "Permanecer sentado sin respaldo", "Ponerse de pie a sentarse", "Transferencias", "De pie con ojos cerrados", "De pie con pies juntos", "Alcance hacia delante", "Recoger un objeto del suelo", "Mirar hacia atrás", "Girar 360 grados", "Colocar pies alternos en un escalón", "Posición en tándem", "Apoyo unipodal"].map((prompt, index) => ({ id: `berg-${index}`, prompt, options: score04 })),
  },
];

export const functionalTests = [
  { id: "tug", name: "Timed Up and Go", unit: "s", description: "Tiempo para levantarse, caminar 3 m, girar, regresar y sentarse.", reference: "Podsiadlo D, Richardson S. 1991.", referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/1991946/" },
  { id: "five-chair", name: "Cinco levantadas de silla", unit: "s", description: "Tiempo requerido para completar cinco levantadas sin usar los brazos.", reference: "Componente funcional de fuerza de miembros inferiores.", referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/8126356/" },
  { id: "six-minute", name: "Prueba de marcha de seis minutos", unit: "m", description: "Distancia total recorrida durante seis minutos.", reference: "ATS Statement: Guidelines for the Six-Minute Walk Test. 2002.", referenceUrl: "https://doi.org/10.1164/ajrccm.166.1.at1102" },
  { id: "gait-speed", name: "Velocidad de marcha en 4 metros", unit: "s", description: "Tiempo empleado para recorrer cuatro metros a paso habitual.", reference: "Prueba de marcha utilizada en la SPPB.", referenceUrl: "https://pubmed.ncbi.nlm.nih.gov/8126356/" },
] as const;

export type FunctionalTestId = (typeof functionalTests)[number]["id"];
export type FunctionalTestValues = Partial<Record<FunctionalTestId, number>>;

export function scoreInstrument(
  instrument: AssessmentInstrument,
  responses: Record<string, number | undefined> = {},
): InstrumentResult {
  const answeredValues = instrument.items
    .map((item) => responses[item.id])
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const score = answeredValues.reduce((total, value) => total + value, 0);
  const maximum = instrument.items.reduce(
    (total, item) => total + Math.max(...item.options.map((option) => option.value)),
    0,
  );
  const complete = answeredValues.length === instrument.items.length;
  return {
    score,
    maximum,
    answered: answeredValues.length,
    totalItems: instrument.items.length,
    complete,
    interpretation: complete
      ? instrument.interpretation(score)
      : `Instrumento incompleto: ${answeredValues.length}/${instrument.items.length} ítems respondidos.`,
  };
}

export function completedInstrumentResults(responses: InstrumentResponses) {
  return assessmentInstruments
    .map((instrument) => ({ instrument, result: scoreInstrument(instrument, responses[instrument.id]) }))
    .filter(({ result }) => result.complete);
}
