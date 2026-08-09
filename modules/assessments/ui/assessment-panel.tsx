"use client";

import { useMemo, useState } from "react";
import {
  assessmentInstruments,
  completedInstrumentResults,
  functionalTests,
  scoreInstrument,
  type FunctionalTestId,
  type FunctionalTestValues,
  type InstrumentResponses,
} from "../domain/assessment-instruments";
import type { ClinicalSuggestion } from "../domain/clinical-guidance";

type Props = {
  responses: InstrumentResponses;
  testValues: FunctionalTestValues;
  suggestions: ClinicalSuggestion[];
  saving: boolean;
  onResponsesChange: (responses: InstrumentResponses) => void;
  onTestValuesChange: (values: FunctionalTestValues) => void;
  onSave: (
    data: Record<string, unknown>,
    scoreText: string,
    interpretation: string,
    recommendation: string,
  ) => void;
};

export function AssessmentPanel({
  responses,
  testValues,
  suggestions,
  saving,
  onResponsesChange,
  onTestValuesChange,
  onSave,
}: Props) {
  const [filter, setFilter] = useState<"recommended" | "all">("recommended");
  const suggestedIds = useMemo(
    () => new Set(suggestions.map((suggestion) => suggestion.instrumentId)),
    [suggestions],
  );
  const completed = completedInstrumentResults(responses);
  const recordedTests = functionalTests.filter((test) => {
    const value = testValues[test.id];
    return typeof value === "number" && Number.isFinite(value) && value >= 0;
  });
  const visibleInstruments = filter === "all"
    ? assessmentInstruments
    : assessmentInstruments.filter((instrument) => suggestedIds.has(instrument.id));
  const visibleTests = filter === "all"
    ? functionalTests
    : functionalTests.filter((test) => suggestedIds.has(test.id));

  function updateResponse(instrumentId: string, itemId: string, rawValue: string) {
    const nextValue = rawValue === "" ? undefined : Number(rawValue);
    onResponsesChange({
      ...responses,
      [instrumentId]: {
        ...responses[instrumentId],
        [itemId]: nextValue,
      },
    });
  }

  function updateTest(testId: FunctionalTestId, rawValue: string) {
    const next = { ...testValues };
    if (rawValue === "") delete next[testId];
    else next[testId] = Number(rawValue);
    onTestValuesChange(next);
  }

  function saveAssessments() {
    const interpretations = completed.map(
      ({ instrument, result }) =>
        `${instrument.shortName}: ${result.score}/${result.maximum}, ${result.interpretation.toLowerCase()}`,
    );
    const testSentences = recordedTests.map((test) =>
      `${test.name}: ${testValues[test.id]} ${test.unit}`,
    );
    onSave(
      {
        responses,
        testValues,
        completed: completed.map(({ instrument, result }) => ({
          id: instrument.id,
          name: instrument.shortName,
          ...result,
        })),
      },
      `${completed.length}/${assessmentInstruments.length} escalas completas · ${recordedTests.length}/${functionalTests.length} pruebas registradas`,
      [...interpretations, ...testSentences].join(". ") || "No existen instrumentos completos todavía.",
      "Integrar los resultados con la historia clínica, observación del movimiento, objetivos del paciente y juicio fisioterapéutico.",
    );
  }

  return (
    <>
      <section className="clinical-guidance" aria-label="Sugerencias de valoración">
        <div>
          <small>APOYO A LA SELECCIÓN CLÍNICA</small>
          <h4>Instrumentos sugeridos según el expediente</h4>
          <p>
            Estas sugerencias se generan a partir de diagnósticos, antecedentes y motivo de consulta.
            El profesional decide cuáles son seguros y pertinentes para cada paciente.
          </p>
        </div>
        <div className="suggestion-list">
          {suggestions.map((suggestion) => (
            <article key={suggestion.instrumentId}>
              <strong>{suggestion.name}</strong>
              <span>{suggestion.reason}</span>
            </article>
          ))}
        </div>
      </section>

      <div className="assessment-toolbar">
        <div>
          <strong>{completed.length} escalas completas</strong>
          <span>{recordedTests.length} pruebas físicas registradas</span>
        </div>
        <div className="segmented-control" aria-label="Filtrar instrumentos">
          <button className={filter === "recommended" ? "active" : ""} onClick={() => setFilter("recommended")} type="button">Sugeridos</button>
          <button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")} type="button">Todos</button>
        </div>
      </div>

      <div className="instrument-list">
        {visibleInstruments.map((instrument) => {
          const result = scoreInstrument(instrument, responses[instrument.id]);
          const recommended = suggestedIds.has(instrument.id);
          return (
            <details className="instrument-card" key={instrument.id}>
              <summary>
                <div>
                  <span>{instrument.domain}</span>
                  <strong>{instrument.name}</strong>
                  <small>{instrument.description}</small>
                </div>
                <div className="instrument-status">
                  {recommended && <em>Recomendado</em>}
                  <b>{result.answered}/{result.totalItems}</b>
                </div>
              </summary>
              <div className="instrument-body">
                <div className="instrument-items">
                  {instrument.items.map((item, index) => (
                    <label className="instrument-item" key={item.id}>
                      <span><b>{index + 1}.</b> {item.prompt}</span>
                      <select
                        onChange={(event) => updateResponse(instrument.id, item.id, event.target.value)}
                        value={responses[instrument.id]?.[item.id] ?? ""}
                      >
                        <option value="">Seleccionar respuesta</option>
                        {item.options.map((option) => (
                          <option key={`${item.id}-${option.value}-${option.label}`} value={option.value}>
                            {option.label} ({option.value})
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <aside className="instrument-result">
                  <small>RESULTADO ACTUAL</small>
                  <strong>{result.score}/{result.maximum}</strong>
                  <p>{result.interpretation}</p>
                  {instrument.administrationNote && <p className="instrument-note">{instrument.administrationNote}</p>}
                  <a href={instrument.referenceUrl} rel="noreferrer" target="_blank">{instrument.reference}</a>
                </aside>
              </div>
            </details>
          );
        })}
      </div>

      <section className="functional-tests">
        <header>
          <small>PRUEBAS FUNCIONALES COMPLEMENTARIAS</small>
          <h4>Registro objetivo del desempeño</h4>
          <p>Se guardan los valores observados sin añadir puntos de corte nuevos hasta validar las fórmulas y protocolos.</p>
        </header>
        <div className="clinical-grid two">
          {visibleTests.map((test) => (
            <label className="clinical-field" key={test.id}>
              <span>{test.name}</span>
              <small>{test.description}</small>
              <div className="input-suffix">
                <input
                  min="0"
                  onChange={(event) => updateTest(test.id, event.target.value)}
                  step="any"
                  type="number"
                  value={testValues[test.id] ?? ""}
                />
                <small>{test.unit}</small>
              </div>
              <a href={test.referenceUrl} rel="noreferrer" target="_blank">Fuente: {test.reference}</a>
            </label>
          ))}
        </div>
      </section>

      <button className="primary-button" disabled={saving} onClick={saveAssessments} type="button">
        Guardar escalas y pruebas
      </button>
    </>
  );
}
