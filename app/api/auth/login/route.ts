import {
  AuthenticationRequiredError,
  jsonResponse,
  loginWithPassword,
} from "@/server/supabase-http";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    if (!email || !password) {
      return jsonResponse(
        { error: "Ingresa el correo y la contraseña." },
        400,
      );
    }

    const session = await loginWithPassword(request, email, password);
    return jsonResponse(
      { user: session.user },
      200,
      session.setCookies,
    );
  } catch (error) {
    const invalid = error instanceof AuthenticationRequiredError;
    return jsonResponse(
      {
        error: invalid
          ? "Correo o contraseña incorrectos."
          : error instanceof Error
            ? error.message
            : "No se pudo iniciar sesión.",
      },
      invalid ? 401 : 500,
    );
  }
}

