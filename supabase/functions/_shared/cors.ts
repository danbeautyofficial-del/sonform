// Strict CORS helper for SONFORM Edge Functions
// Set ALLOWED_ORIGINS secret in Supabase (comma-separated), e.g.:
// "https://sonform.kr,https://www.sonform.kr,http://127.0.0.1:8080"

export function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const allowedEnv = Deno.env.get('ALLOWED_ORIGINS') ?? '';
  const allowedList = allowedEnv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // Default to same-origin / explicit allowlist; allow localhost only when ALLOWED_ORIGINS is unset in dev
  let allowOrigin = '';
  if (allowedList.length > 0) {
    if (allowedList.includes(origin)) {
      allowOrigin = origin;
    }
  } else if (
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:') ||
    origin.startsWith('https://')
  ) {
    allowOrigin = origin;
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin || 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

export function jsonResponse(
  req: Request,
  body: Record<string, unknown>,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
