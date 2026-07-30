import {
  deletePatient,
  getPatientRecord,
} from "@/server/patients-repository";
import {
  AuthenticationRequiredError,
  jsonResponse,
  requireClinicalSession,
} from "@/server/supabase-http";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const session = await requireClinicalSession(request);
    const { id } = await context.params;
    const patient = await getPatientRecord(session.accessToken, id);
    return patient
      ? jsonResponse({ patient }, 200, session.setCookies)
      : jsonResponse(
          { error: "Paciente no encontrado." },
          404,
          session.setCookies,
        );
  } catch (error) {
    const unauthorized = error instanceof AuthenticationRequiredError;
    return jsonResponse(
      {
        error: unauthorized
          ? error.message
          : error instanceof Error
            ? error.message
            : "No se pudo abrir el expediente.",
      },
      unauthorized ? 401 : 500,
    );
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const session = await requireClinicalSession(request);
    const { id } = await context.params;
    const deleted = await deletePatient(session.accessToken, id);
    return deleted
      ? jsonResponse({ deleted: true }, 200, session.setCookies)
      : jsonResponse(
          { error: "Paciente no encontrado." },
          404,
          session.setCookies,
        );
  } catch (error) {
    const unauthorized = error instanceof AuthenticationRequiredError;
    return jsonResponse(
      {
        error: unauthorized
          ? error.message
          : error instanceof Error
            ? error.message
            : "No se pudo borrar el registro.",
      },
      unauthorized ? 401 : 500,
    );
  }
}

