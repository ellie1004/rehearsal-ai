export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status });
}

export function fail(code: string, message: string, status = 400): Response {
  return Response.json({ error: code, message }, { status });
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
