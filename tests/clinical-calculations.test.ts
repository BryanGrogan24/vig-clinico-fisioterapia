import assert from "node:assert/strict";
import test from "node:test";
import {
  bmi,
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
  assert.deepEqual(nutritionEstimate(70, "cronica"), {
    calories: 2100,
    protein: 84,
    proteinFactor: 1.2,
  });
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
