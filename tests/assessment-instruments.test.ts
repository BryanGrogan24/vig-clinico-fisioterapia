import assert from "node:assert/strict";
import test from "node:test";

import {
  assessmentInstruments,
  scoreInstrument,
} from "../modules/assessments/domain/assessment-instruments.ts";
import {
  metActivityCatalog,
  recommendAssessments,
} from "../modules/assessments/domain/clinical-guidance.ts";
import { gripAssessment } from "../modules/assessments/domain/clinical-calculations.ts";

test("calcula una escala completa a partir de sus ítems", () => {
  const barthel = assessmentInstruments.find((instrument) => instrument.id === "barthel");
  assert.ok(barthel);
  const responses = Object.fromEntries(
    barthel.items.map((item) => [item.id, Math.max(...item.options.map((option) => option.value))]),
  );
  const result = scoreInstrument(barthel, responses);
  assert.equal(result.complete, true);
  assert.equal(result.score, 100);
  assert.equal(result.maximum, 100);
  assert.match(result.interpretation, /Independencia/);
});

test("no interpreta como completa una escala con respuestas pendientes", () => {
  const pfeiffer = assessmentInstruments.find((instrument) => instrument.id === "pfeiffer");
  assert.ok(pfeiffer);
  const result = scoreInstrument(pfeiffer, { "pfeiffer-0": 0 });
  assert.equal(result.complete, false);
  assert.match(result.interpretation, /1\/10/);
});

test("sugiere instrumentos relacionados con la patología registrada", () => {
  const suggestions = recommendAssessments("Paciente con enfermedad de Parkinson e inestabilidad");
  const ids = new Set(suggestions.map((suggestion) => suggestion.instrumentId));
  assert.ok(ids.has("tinetti"));
  assert.ok(ids.has("berg"));
  assert.ok(ids.has("tug"));
});

test("incluye un catálogo amplio de actividades MET para personas mayores", () => {
  assert.ok(metActivityCatalog.length >= 20);
  assert.equal(metActivityCatalog.find((item) => item.id === "walk-cane")?.met, 3.5);
});

test("acepta cinco intentos por cada mano en dinamometría", () => {
  const result = gripAssessment("Femenino", [12, 14, 13, 15, 14, 11, 10, 12, 13, 12]);
  assert.equal(result.best, 15);
});
