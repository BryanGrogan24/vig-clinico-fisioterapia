import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateAge,
  emptyPatient,
  hasErrors,
  validatePatient,
  type PatientInput,
} from "../modules/patients/domain/patient.ts";

function validPatient(): PatientInput {
  return {
    ...emptyPatient,
    nationalId: "0912345678",
    firstNames: "María Elena",
    lastNames: "Vera Ruiz",
    birthDate: "1948-05-10",
    sexAtBirth: "Femenino",
    phone: "0999999999",
    emergencyName: "Ana Vera",
    emergencyPhone: "0988888888",
    reasonForConsult: "Inestabilidad durante la marcha.",
    fallsLastYear: "0",
    systolic: "128",
    diastolic: "76",
    heartRate: "72",
    respiratoryRate: "16",
    spo2: "97",
    temperature: "36.5",
    weight: "62",
    height: "154",
    consent: true,
  };
}

test("calcula la edad sin adelantar el cumpleaños", () => {
  assert.equal(calculateAge("1948-08-15", new Date("2026-07-27T12:00:00")), 77);
  assert.equal(calculateAge("1948-07-20", new Date("2026-07-27T12:00:00")), 78);
});

test("acepta una historia clínica coherente", () => {
  assert.equal(hasErrors(validatePatient(validPatient())), false);
});

test("rechaza pacientes fuera de la población objetivo", () => {
  const errors = validatePatient({
    ...validPatient(),
    birthDate: "1980-01-01",
  });
  assert.match(errors.birthDate ?? "", /60 años/);
});

test("rechaza constantes imposibles y presión arterial incoherente", () => {
  const errors = validatePatient({
    ...validPatient(),
    systolic: "70",
    diastolic: "90",
    spo2: "140",
    temperature: "55",
  });
  assert.match(errors.systolic ?? "", /mayor que la diastólica/);
  assert.match(errors.spo2 ?? "", /50 y 100/);
  assert.match(errors.temperature ?? "", /32 y 43/);
});

test("solicita temor a caer cuando existen caídas", () => {
  const errors = validatePatient({
    ...validPatient(),
    fallsLastYear: "2",
    fearOfFalling: "",
  });
  assert.match(errors.fearOfFalling ?? "", /temor a caer/);
});

test("no permite guardar sin consentimiento", () => {
  const errors = validatePatient({
    ...validPatient(),
    consent: false,
  });
  assert.match(errors.consent ?? "", /consentimiento/);
});
