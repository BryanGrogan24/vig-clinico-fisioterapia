import {
  hasErrors,
  type PatientInput,
  validatePatient,
} from "@/modules/patients/domain/patient";
import {
  insertPatient,
  listPatients,
} from "@/server/patients-repository";
import {
  AuthenticationRequiredError,
  jsonResponse,
  requireClinicalSession,
} from "@/server/supabase-http";

export async function GET(request: Request) {
  try {
    const session = await requireClinicalSession(request);
    const patients = await listPatients(session.accessToken);
    return jsonResponse({ patients }, 200, session.setCookies);
  } catch (error) {
    const unauthorized = error instanceof AuthenticationRequiredError;
    return jsonResponse(
      {
        error: unauthorized
          ? error.message
          : error instanceof Error
            ? error.message
            : "No se pudo consultar pacientes.",
      },
      unauthorized ? 401 : 500,
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireClinicalSession(request);
    const input = (await request.json()) as PatientInput;
    const errors = validatePatient(input);
    if (hasErrors(errors)) {
      return jsonResponse(
        {
          error: "La historia clínica contiene datos inválidos.",
          errors,
        },
        400,
        session.setCookies,
      );
    }

    const patient = await insertPatient(session.accessToken, input);
    return jsonResponse({ patient }, 201, session.setCookies);
  } catch (error) {
    const unauthorized = error instanceof AuthenticationRequiredError;
    const message =
      error instanceof Error ? error.message : "No se pudo guardar el paciente.";
    const duplicate =
      (error as { code?: string }).code === "23505" ||
      message.toLowerCase().includes("unique");
    return jsonResponse(
      {
        error: unauthorized
          ? message
          : duplicate
            ? "Ya existe un paciente con ese documento de identidad."
            : message,
      },
      unauthorized ? 401 : duplicate ? 409 : 500,
    );
  }
}

