import {
  clearSessionCookies,
  jsonResponse,
  logoutSession,
  requireClinicalSession,
} from "@/server/supabase-http";

export async function POST(request: Request) {
  let accessToken: string | undefined;
  try {
    accessToken = (await requireClinicalSession(request)).accessToken;
  } catch {
    accessToken = undefined;
  }
  await logoutSession(accessToken);
  return jsonResponse(
    { signedOut: true },
    200,
    clearSessionCookies(request),
  );
}

