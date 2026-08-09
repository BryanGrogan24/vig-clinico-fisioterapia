export type ClinicalSuggestion = {
  instrumentId: string;
  name: string;
  reason: string;
};

type SuggestionRule = {
  terms: string[];
  suggestions: ClinicalSuggestion[];
};

const rules: SuggestionRule[] = [
  {
    terms: ["caida", "fractura", "inestabilidad", "vertigo", "osteoporosis"],
    suggestions: [
      { instrumentId: "tinetti", name: "Tinetti", reason: "Explora equilibrio, marcha y riesgo de caídas." },
      { instrumentId: "downton", name: "Downton", reason: "Integra antecedentes, medicación, déficits y marcha." },
      { instrumentId: "berg", name: "Berg", reason: "Amplía la observación del equilibrio funcional." },
      { instrumentId: "tug", name: "Timed Up and Go", reason: "Registra movilidad funcional cronometrada." },
    ],
  },
  {
    terms: ["acv", "ictus", "evento cerebrovascular", "hemiparesia", "hemiplejia"],
    suggestions: [
      { instrumentId: "barthel", name: "Barthel", reason: "Cuantifica independencia en actividades básicas." },
      { instrumentId: "katz", name: "Katz", reason: "Identifica las funciones básicas comprometidas." },
      { instrumentId: "berg", name: "Berg", reason: "Valora equilibrio funcional después de una lesión neurológica." },
      { instrumentId: "sppb", name: "SPPB", reason: "Resume desempeño de miembros inferiores." },
    ],
  },
  {
    terms: ["parkinson", "parkinsonismo"],
    suggestions: [
      { instrumentId: "tinetti", name: "Tinetti", reason: "Permite observar alteraciones de equilibrio y marcha." },
      { instrumentId: "berg", name: "Berg", reason: "Amplía la valoración del control postural." },
      { instrumentId: "tug", name: "Timed Up and Go", reason: "Registra movilidad funcional y giros." },
      { instrumentId: "sppb", name: "SPPB", reason: "Valora equilibrio, marcha y levantarse de la silla." },
    ],
  },
  {
    terms: ["demencia", "alzheimer", "deterioro cognitivo", "confusion", "desorientacion"],
    suggestions: [
      { instrumentId: "pfeiffer", name: "Pfeiffer", reason: "Tamizaje breve de orientación, memoria y cálculo." },
      { instrumentId: "barthel", name: "Barthel", reason: "Documenta repercusión funcional en actividades básicas." },
      { instrumentId: "lawton", name: "Lawton-Brody", reason: "Explora actividades instrumentales sensibles al deterioro funcional." },
    ],
  },
  {
    terms: ["depresion", "animo", "aislamiento", "duelo"],
    suggestions: [
      { instrumentId: "yesavage", name: "Yesavage GDS-15", reason: "Tamizaje de síntomas depresivos en personas mayores." },
      { instrumentId: "lawton", name: "Lawton-Brody", reason: "Permite relacionar el estado de ánimo con la participación instrumental." },
    ],
  },
  {
    terms: ["sarcopenia", "desnutricion", "malnutricion", "perdida de peso", "debilidad"],
    suggestions: [
      { instrumentId: "mna-sf", name: "MNA-SF", reason: "Tamizaje de riesgo nutricional." },
      { instrumentId: "sarc-f", name: "SARC-F", reason: "Tamizaje funcional de riesgo de sarcopenia." },
      { instrumentId: "sppb", name: "SPPB", reason: "Registra desempeño físico de miembros inferiores." },
      { instrumentId: "grip", name: "Dinamometría", reason: "Complementa la valoración de fuerza muscular." },
    ],
  },
  {
    terms: ["epoc", "pulmonar", "respiratoria", "cardiaca", "cardiovascular", "insuficiencia cardiaca"],
    suggestions: [
      { instrumentId: "six-minute", name: "Marcha de seis minutos", reason: "Registra tolerancia funcional al esfuerzo mediante distancia." },
      { instrumentId: "sppb", name: "SPPB", reason: "Valora desempeño físico global de miembros inferiores." },
      { instrumentId: "barthel", name: "Barthel", reason: "Relaciona síntomas con independencia cotidiana." },
    ],
  },
  {
    terms: ["artrosis", "artritis", "rodilla", "cadera", "lumbar", "dolor cronico", "protesis"],
    suggestions: [
      { instrumentId: "tug", name: "Timed Up and Go", reason: "Registra movilidad funcional básica." },
      { instrumentId: "five-chair", name: "Cinco levantadas de silla", reason: "Registra desempeño funcional de miembros inferiores." },
      { instrumentId: "berg", name: "Berg", reason: "Permite observar compensaciones y equilibrio funcional." },
      { instrumentId: "barthel", name: "Barthel", reason: "Documenta el impacto sobre actividades básicas." },
    ],
  },
];

const baselineSuggestions: ClinicalSuggestion[] = [
  { instrumentId: "barthel", name: "Barthel", reason: "Perfil general de independencia en actividades básicas." },
  { instrumentId: "sppb", name: "SPPB", reason: "Desempeño físico de miembros inferiores." },
  { instrumentId: "downton", name: "Downton", reason: "Tamizaje multifactorial de riesgo de caídas." },
  { instrumentId: "mna-sf", name: "MNA-SF", reason: "Tamizaje nutricional geriátrico." },
  { instrumentId: "pfeiffer", name: "Pfeiffer", reason: "Tamizaje cognitivo breve." },
  { instrumentId: "yesavage", name: "Yesavage GDS-15", reason: "Tamizaje del estado de ánimo." },
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function recommendAssessments(clinicalText: string): ClinicalSuggestion[] {
  const normalized = normalize(clinicalText);
  const matched = rules
    .filter((rule) => rule.terms.some((term) => normalized.includes(normalize(term))))
    .flatMap((rule) => rule.suggestions);
  const source = matched.length ? matched : baselineSuggestions;
  return [...new Map(source.map((suggestion) => [suggestion.instrumentId, suggestion])).values()];
}

export const metActivityCatalog = [
  { id: "walk-very-slow", name: "Caminata muy lenta (<1 mph)", met: 3.0, category: "Marcha" },
  { id: "walk-slow", name: "Caminata lenta (1–1,9 mph)", met: 4.0, category: "Marcha" },
  { id: "walk-self", name: "Caminata a ritmo elegido", met: 4.0, category: "Marcha" },
  { id: "walk-moderate", name: "Caminata moderada (2,8–3,2 mph)", met: 5.3, category: "Marcha" },
  { id: "walk-brisk", name: "Caminata rápida para ejercicio", met: 6.0, category: "Marcha" },
  { id: "walk-cane", name: "Caminata con bastón", met: 3.5, category: "Marcha asistida" },
  { id: "walk-standard", name: "Caminata con andador estándar", met: 3.5, category: "Marcha asistida" },
  { id: "walk-wheeled", name: "Caminata con andador de ruedas", met: 3.5, category: "Marcha asistida" },
  { id: "stairs-cane", name: "Subir escaleras con bastón", met: 2.0, category: "Escaleras" },
  { id: "stairs-walker", name: "Subir escaleras con andador", met: 3.0, category: "Escaleras" },
  { id: "stairs-slow", name: "Subir escaleras lentamente", met: 4.0, category: "Escaleras" },
  { id: "cycle-light", name: "Bicicleta estática 30–50 W", met: 4.3, category: "Acondicionamiento" },
  { id: "cycle-moderate", name: "Bicicleta estática moderada", met: 5.3, category: "Acondicionamiento" },
  { id: "resistance-light", name: "Fuerza con resistencia ligera", met: 2.3, category: "Fuerza" },
  { id: "resistance-multiple", name: "Fuerza, múltiples ejercicios", met: 4.3, category: "Fuerza" },
  { id: "chair-class", name: "Clase de ejercicio en silla", met: 3.8, category: "Ejercicio terapéutico" },
  { id: "therapy-ball", name: "Ejercicio terapéutico con balón", met: 3.5, category: "Ejercicio terapéutico" },
  { id: "chair-yoga", name: "Yoga en silla", met: 2.8, category: "Movilidad" },
  { id: "chair-tai-chi", name: "Tai chi en silla", met: 2.8, category: "Equilibrio" },
  { id: "tai-chi", name: "Tai chi de pie", met: 3.8, category: "Equilibrio" },
  { id: "shopping", name: "Compras caminando con o sin carrito", met: 3.8, category: "Actividad cotidiana" },
  { id: "cooking", name: "Cocinar y servir alimentos", met: 2.8, category: "Actividad cotidiana" },
  { id: "housework", name: "Limpieza doméstica moderada", met: 4.3, category: "Actividad cotidiana" },
] as const;

export const metCatalogReference = {
  label: "Older Adult Compendium of Physical Activities (2024): valores MET60+ para adultos de 60 años o más.",
  url: "https://pacompendium.com/older-adult-compendium/",
};
