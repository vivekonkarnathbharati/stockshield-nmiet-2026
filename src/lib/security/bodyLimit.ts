export const MAX_BODY_BYTES = 20_480;

export type BodyReadResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

/**
 * Reads raw request text to enforce a strict byte cap without trusting Content-Length.
 */
export async function readBoundedJson(
  req: Request,
  maxBytes: number = MAX_BODY_BYTES
): Promise<BodyReadResult> {
  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    return { ok: false, status: 413, error: "Request body exceeds 20 KB limit." };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "JSON body must be an object." };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: "Malformed JSON request body." };
  }
}
