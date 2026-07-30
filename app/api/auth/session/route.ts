import {
  AuthenticationRequiredError,
  jsonResponse,
  requireClinicalSession,
} from "@/server/supabase-http";

export async function GET(request: Request) {
  try {
    const session = await requireClinicalSession(request);
    return jsonResponse(
      { user: session.user },
      200,
      session.setCookies,
    );
  } catch (error) {
    const unauthorized = error instanceof AuthenticationRequiredError;
    return jsonResponse(
      { user: null, error: unauthorized ? error.message : "Sesión no disponible." },
      unauthorized ? 401 : 500,
    );
  }
}

