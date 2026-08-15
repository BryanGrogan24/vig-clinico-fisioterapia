import assert from "node:assert/strict";
import test from "node:test";
import {
  bmi,
  caloricFormula,
  caloricRequirement,
  energyBalance,
  friedAssessment,
  gripAssessment,
  hydration,
  metExercise,
  nutritionEstimate,
  scaleInterpretation,
} from "../modules/assessments/domain/clinical-calculations.ts";

test("calcula IMC y requerimientos nutricionales", () => {
  assert.equal(bmi(70, 170), 24.2);
  assert.deepEqual(nutritionEstimate("Masculino", 70, 170, 70, "cronica"), {
    calories: 1418,
    protein: 84,
    proteinFactor: 1.2,
  });
});

test("aplica el requerimiento calórico indicado para hombres y mujeres", () => {
  assert.equal(caloricRequirement("Masculino", 70, 170, 70), 1418);
  assert.equal(caloricRequirement("Femenino", 60, 160, 75), 1064);
  assert.match(caloricFormula("Masculino"), /\+ 5$/);
  assert.match(caloricFormula("Femenino"), /- 161$/);
  assert.equal(caloricRequirement("No especifica", 70, 170, 70), 0);
});

test("clasifica balance, fuerza y fragilidad", () => {
  assert.equal(energyBalance(1600, 2000).status, "Déficit");
  assert.match(gripAssessment("Femenino", [12, 14, 13]).interpretation, /reducida/);
  assert.equal(friedAssessment([true, true, true, false, false]).classification, "Frágil");
});

test("calcula hidratación, METs e interpreta escalas", () => {
  assert.deepEqual(hydration(60, 1500, 1100), { target: 1800, balance: 400, coverage: 83 });
  assert.equal(metExercise(4, 70, 30).calories, 147);
  assert.equal(scaleInterpretation("MNA-SF", 10), "Riesgo de malnutrición");
});

test("simula dos pacientes geriátricos de prueba de principio a fin", () => {
  const patientMale = {
    sex: "Masculino",
    age: 70,
    weight: 70,
    height: 170,
    consumed: 1200,
  };
  const maleRequired = caloricRequirement(
    patientMale.sex,
    patientMale.weight,
    patientMale.height,
    patientMale.age,
  );
  assert.equal(maleRequired, 1418);
  assert.equal(energyBalance(patientMale.consumed, maleRequired).status, "Déficit");
  assert.equal(gripAssessment(patientMale.sex, [24, 25, 26, 25, 24, 23, 24, 25, 24, 23]).best, 26);

  const patientFemale = {
    sex: "Femenino",
    age: 75,
    weight: 60,
    height: 160,
    consumed: 1100,
  };
  const femaleRequired = caloricRequirement(
    patientFemale.sex,
    patientFemale.weight,
    patientFemale.height,
    patientFemale.age,
  );
  assert.equal(femaleRequired, 1064);
  assert.equal(energyBalance(patientFemale.consumed, femaleRequired).status, "Balance neutro");
  assert.deepEqual(hydration(patientFemale.weight, 1800, 1300), {
    target: 1800,
    balance: 500,
    coverage: 100,
  });
});
