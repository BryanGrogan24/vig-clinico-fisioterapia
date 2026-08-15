export function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function bmi(weightKg: number, heightCm: number) {
  if (weightKg <= 0 || heightCm <= 0) return 0;
  return round(weightKg / (heightCm / 100) ** 2);
}

export function bmiInterpretation(value: number) {
  if (!value) return "Datos incompletos";
  if (value < 22) return "IMC bajo para la referencia geriátrica; ampliar tamizaje nutricional.";
  if (value < 27) return "IMC dentro del rango de referencia geriátrico.";
  return "IMC elevado; interpretar junto con composición corporal y estado funcional.";
}

export function caloricRequirement(
  sex: string,
  weightKg: number,
  heightCm: number,
  age: number,
) {
  if (weightKg <= 0 || heightCm <= 0 || age <= 0) return 0;

  const common = 10 * weightKg + 6.25 * heightCm - 5 * age;
  if (sex === "Masculino") return round(common + 5, 0);
  if (sex === "Femenino") return round(common - 161, 0);
  return 0;
}

export function caloricFormula(sex: string) {
  if (sex === "Masculino") {
    return "10 x peso (kg) + 6.25 x altura (cm) - 5 x edad (años) + 5";
  }
  if (sex === "Femenino") {
    return "10 x peso (kg) + 6.25 x altura (cm) - 5 x edad (años) - 161";
  }
  return "Requiere sexo masculino o femenino para aplicar la fórmula indicada.";
}

export function nutritionEstimate(
  sex: string,
  weightKg: number,
  heightCm: number,
  age: number,
  condition: string,
) {
  const proteinFactor = condition === "aguda" ? 1.5 : condition === "cronica" ? 1.2 : 1;
  return {
    calories: caloricRequirement(sex, weightKg, heightCm, age),
    protein: round(weightKg * proteinFactor, 0),
    proteinFactor,
  };
}

export function mifflin(
  sex: string,
  weightKg: number,
  heightCm: number,
  age: number,
  activityFactor: number,
  stressFactor: number,
) {
  const basal = caloricRequirement(sex, weightKg, heightCm, age);
  return { basal, total: round(basal * activityFactor * stressFactor, 0) };
}

export function hydration(weightKg: number, intakeMl: number, outputMl: number) {
  const target = round(weightKg * 30, 0);
  const balance = round(intakeMl - outputMl, 0);
  const coverage = target ? round((intakeMl / target) * 100, 0) : 0;
  return { target, balance, coverage };
}

export function metExercise(met: number, weightKg: number, minutes: number) {
  const calories = round(((met * 3.5 * weightKg) / 200) * minutes, 0);
  const intensity = met < 3 ? "Ligera" : met < 6 ? "Moderada" : "Vigorosa";
  return { calories, intensity };
}

export function energyBalance(consumed: number, required: number) {
  const difference = round(consumed - required, 0);
  const percentage = required ? round((consumed / required) * 100, 0) : 0;
  const status = percentage < 90 ? "Déficit" : percentage > 110 ? "Superávit" : "Balance neutro";
  return { difference, percentage, status };
}

export function gripAssessment(sex: string, values: number[]) {
  const valid = values.filter((value) => Number.isFinite(value) && value >= 0);
  const best = valid.length ? Math.max(...valid) : 0;
  const cutoff = sex === "Masculino" ? 27 : 16;
  return {
    best: round(best),
    cutoff,
    interpretation: best < cutoff ? "Fuerza de agarre reducida (probable dinapenia)." : "Fuerza de agarre sobre el punto de corte.",
  };
}

export function friedAssessment(criteria: boolean[]) {
  const score = criteria.filter(Boolean).length;
  return {
    score,
    classification: score === 0 ? "Robusto" : score <= 2 ? "Pre-frágil" : "Frágil",
  };
}

export function scaleInterpretation(name: string, score: number) {
  const rules: Record<string, (value: number) => string> = {
    Barthel: (v) => (v >= 100 ? "Independencia" : v >= 60 ? "Dependencia leve" : v >= 40 ? "Dependencia moderada" : v >= 20 ? "Dependencia grave" : "Dependencia total"),
    Lawton: (v) => (v >= 8 ? "Independencia instrumental" : v >= 5 ? "Dependencia leve/moderada" : "Dependencia importante"),
    Tinetti: (v) => (v < 19 ? "Alto riesgo de caídas" : v < 25 ? "Riesgo moderado de caídas" : "Riesgo bajo"),
    SPPB: (v) => (v <= 3 ? "Limitación severa" : v <= 6 ? "Limitación moderada" : v <= 9 ? "Limitación leve" : "Desempeño conservado"),
    Downton: (v) => (v >= 3 ? "Alto riesgo de caídas" : "Riesgo bajo"),
    "MNA-SF": (v) => (v <= 7 ? "Malnutrición" : v <= 11 ? "Riesgo de malnutrición" : "Estado nutricional normal"),
    Yesavage: (v) => (v <= 4 ? "Sin indicios significativos" : v <= 8 ? "Probable depresión leve" : "Probable depresión"),
    Pfeiffer: (v) => (v <= 2 ? "Sin deterioro aparente" : v <= 4 ? "Deterioro leve" : v <= 7 ? "Deterioro moderado" : "Deterioro severo"),
  };
  return rules[name]?.(score) ?? "Registrar interpretación profesional.";
}
