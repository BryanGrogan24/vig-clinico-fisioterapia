import { env } from "cloudflare:workers";

const ACCESS_COOKIE = "vig_access_token";
const REFRESH_COOKIE = "vig_refresh_token";
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;
const DEFAULT_SUPABASE_URL = "https://yxdmqvizostkamawvscl.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_W7UBvy-yR8lKvCF0_65VEQ_GzR__tUY";

type SupabaseUser = {
  id: string;
  email?: string;
  user_metadata?: {
    full_name?: string;
    name?: string;
  };
};

type AuthPayload = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: SupabaseUser;
};

export type ClinicalUser = {
  id: string;
  email: string;
  displayName: string;
};

export type ClinicalSession = {
  accessToken: string;
  user: ClinicalUser;
  setCookies: string[];
};

export class AuthenticationRequiredError extends Error {
  constructor(message = "Debes iniciar sesión para continuar.") {
    super(message);
    this.name = "AuthenticationRequiredError";
  }
}

function config() {
  const url = (env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, "");
  const publishableKey =
    env.SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY;
  return { url, publishableKey };
}

function parseCookies(request: Request) {
  const values = new Map<string, string>();
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!name) continue;
    try {
      values.set(name, decodeURIComponent(value));
    } catch {
      values.set(name, value);
    }
  }
  return values;
}

function cookie(
  request: Request,
  name: string,
  value: string,
  maxAge: number,
) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function sessionCookies(request: Request, payload: AuthPayload) {
  return [
    cookie(
      request,
      ACCESS_COOKIE,
      payload.access_token,
      Math.max(60, payload.expires_in),
    ),
    cookie(
      request,
      REFRESH_COOKIE,
      payload.refresh_token,
      REFRESH_MAX_AGE,
    ),
  ];
}

export function clearSessionCookies(request: Request) {
  return [
    cookie(request, ACCESS_COOKIE, "", 0),
    cookie(request, REFRESH_COOKIE, "", 0),
  ];
}

async function authRequest<T>(path: string, init: RequestInit): Promise<T> {
  const { url, publishableKey } = config();
  const response = await fetch(`${url}/auth/v1${path}`, {
    ...init,
    headers: {
      apikey: publishableKey,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const payload = (await response.json().catch(() => ({}))) as {
    message?: string;
    error_description?: string;
  };
  if (!response.ok) {
    throw new AuthenticationRequiredError(
      payload.error_description ??
        payload.message ??
        "No se pudo validar la sesión.",
    );
  }
  return payload as T;
}

function clinicalUser(user: SupabaseUser): ClinicalUser {
  const email = user.email ?? "";
  return {
    id: user.id,
    email,
    displayName:
      user.user_metadata?.full_name ??
      user.user_metadata?.name ??
      email.split("@")[0] ??
      "Profesional clínico",
  };
}

export async function loginWithPassword(
  request: Request,
  email: string,
  password: string,
): Promise<ClinicalSession> {
  const payload = await authRequest<AuthPayload>(
    "/token?grant_type=password",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    },
  );
  return {
    accessToken: payload.access_token,
    user: clinicalUser(payload.user),
    setCookies: sessionCookies(request, payload),
  };
}

async function userForAccessToken(accessToken: string) {
  return authRequest<SupabaseUser>("/user", {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

async function refreshSession(request: Request, refreshToken: string) {
  const payload = await authRequest<AuthPayload>(
    "/token?grant_type=refresh_token",
    {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    },
  );
  return {
    accessToken: payload.access_token,
    user: clinicalUser(payload.user),
    setCookies: sessionCookies(request, payload),
  } satisfies ClinicalSession;
}

export async function requireClinicalSession(
  request: Request,
): Promise<ClinicalSession> {
  const cookies = parseCookies(request);
  const accessToken = cookies.get(ACCESS_COOKIE);
  const refreshToken = cookies.get(REFRESH_COOKIE);

  if (accessToken) {
    try {
      const user = await userForAccessToken(accessToken);
      return {
        accessToken,
        user: clinicalUser(user),
        setCookies: [],
      };
    } catch (error) {
      if (!(error instanceof AuthenticationRequiredError)) throw error;
    }
  }

  if (refreshToken) {
    return refreshSession(request, refreshToken);
  }

  throw new AuthenticationRequiredError();
}

export async function logoutSession(accessToken?: string) {
  if (!accessToken) return;
  try {
    await authRequest("/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    // La cookie local se elimina incluso si la sesión ya expiró en Supabase.
  }
}

export function jsonResponse(
  body: unknown,
  status = 200,
  setCookies: string[] = [],
) {
  const headers = new Headers({ "Content-Type": "application/json" });
  for (const value of setCookies) headers.append("Set-Cookie", value);
  return new Response(JSON.stringify(body), { status, headers });
}

export async function supabaseRest<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { url, publishableKey } = config();
  const headers = new Headers(init.headers);
  headers.set("apikey", publishableKey);
  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");

  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const details = payload as {
      code?: string;
      message?: string;
      details?: string;
    } | null;
    const error = new Error(
      details?.message ?? details?.details ?? "Supabase rechazó la operación.",
    ) as Error & { status?: number; code?: string };
    error.status = response.status;
    error.code = details?.code;
    throw error;
  }
  return payload as T;
}
