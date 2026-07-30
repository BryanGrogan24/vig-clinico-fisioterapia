import {
  moduleKeys,
  type ModuleKey,
  type ModuleResult,
} from "@/modules/patients/domain/patient";
import {
  getPatientRecord,
  saveModuleResult,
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
      ? jsonResponse({ modules: patient.modules }, 200, session.setCookies)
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
            : "No se pudieron consultar los módulos.",
      },
      unauthorized ? 401 : 500,
    );
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const session = await requireClinicalSession(request);
    const { id } = await context.params;
    const body = (await request.json()) as {
      moduleKey: ModuleKey;
      result: Omit<ModuleResult, "moduleKey" | "updatedAt">;
    };
    if (
      !moduleKeys.includes(body.moduleKey) ||
      !body.result ||
      typeof body.result.data !== "object"
    ) {
      return jsonResponse(
        { error: "Resultado de módulo inválido." },
        400,
        session.setCookies,
      );
    }
    const patient = await saveModuleResult(
      session.accessToken,
      id,
      body.moduleKey,
      body.result,
    );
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
            : "No se pudo guardar el módulo.",
      },
      unauthorized ? 401 : 500,
    );
  }
}

