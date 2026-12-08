import { MAX_BODY_BYTES } from "@/lib/constants";

export { MAX_BODY_BYTES };

export type BodyReadResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: 400 | 413; error: string };

async function readStreamWithLimit(req: Request, maxBytes: number): Promise<string | null> {
  if (!req.body) {
    const raw = await req.text();
    return Buffer.byteLength(raw, "utf8") > maxBytes ? null : raw;
  }
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(Buffer.concat(chunks));
  } finally {
    reader.releaseLock();
  }
}

/**
 * Checks Content-Length early, then stream-reads body with a strict 20 KB cap.
 */
export async function readBoundedJson(
  req: Request,
  maxBytes: number = MAX_BODY_BYTES
): Promise<BodyReadResult> {
  const headerLen = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(headerLen) && headerLen > maxBytes) {
    return { ok: false, status: 413, error: "Request body exceeds 20 KB limit." };
  }

  const raw = await readStreamWithLimit(req, maxBytes);
  if (raw === null) {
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
