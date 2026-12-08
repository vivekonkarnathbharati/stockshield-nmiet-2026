import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

export type GeminiCallResult =
  | { ok: true; text: string }
  | { ok: false; reason: string };

function classifyGeminiError(err: unknown, aborted: boolean): GeminiCallResult {
  const msg = err instanceof Error ? err.message : "Unknown Gemini error";
  if (aborted || msg.toLowerCase().includes("abort") || msg.includes("timed out")) {
    return { ok: false, reason: "Gemini request timed out — deterministic fallback used" };
  }
  if (msg.includes("429")) {
    return { ok: false, reason: "Gemini 429 rate limit — deterministic fallback used" };
  }
  if (msg.includes("503") || msg.includes("UNAVAILABLE")) {
    return { ok: false, reason: "Gemini 503 temporary high demand — deterministic fallback used" };
  }
  return { ok: false, reason: msg };
}

/**
 * Calls Gemini via a singleton client under a strict bounded timeout.
 */
export async function callGeminiWithTimeout(
  prompt: string,
  timeoutMs = 8000,
  jsonMode = false
): Promise<GeminiCallResult> {
  const client = getClient();
  if (!client) return { ok: false, reason: "GEMINI_API_KEY not configured" };

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("Gemini request timed out"));
      }, timeoutMs);
    });

    const response = await Promise.race([
      client.models.generateContent({
        model,
        contents: prompt,
        config: {
          abortSignal: controller.signal,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          ...(jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
      timeoutPromise,
    ]);

    const text = response.text?.trim();
    return text ? { ok: true, text } : { ok: false, reason: "Gemini returned empty response" };
  } catch (err) {
    return classifyGeminiError(err, controller.signal.aborted);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
