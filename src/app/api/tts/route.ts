import { synthesizeSpeechWav } from "@/lib/ai/tts";
import { VOICE_LANG_OPTIONS } from "@/lib/constants";
import { guardJsonPost, jsonError, NO_STORE } from "@/lib/security/simParams";

export const maxDuration = 30;
const MAX_TTS_CHARS = 1200;
const VALID_LANGS = new Set<string>(VOICE_LANG_OPTIONS.map((o) => o.value));

export async function POST(req: Request) {
  const guarded = await guardJsonPost(req);
  if (!guarded.ok) return guarded.response;

  const text = typeof guarded.data.text === "string" ? guarded.data.text.trim() : "";
  const lang = typeof guarded.data.lang === "string" ? guarded.data.lang : "en-IN";
  if (!text) return jsonError("Speech text cannot be empty.", 400);
  if (text.length > MAX_TTS_CHARS) {
    return jsonError(`Speech text exceeds ${MAX_TTS_CHARS} character limit.`, 400);
  }
  if (!VALID_LANGS.has(lang)) {
    return jsonError("Unsupported speech language.", 400);
  }

  const result = await synthesizeSpeechWav(text);
  if (!result.ok) {
    return jsonError(result.reason, result.status);
  }

  return new Response(new Uint8Array(result.audio), {
    status: 200,
    headers: {
      ...NO_STORE,
      "Content-Type": result.contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
