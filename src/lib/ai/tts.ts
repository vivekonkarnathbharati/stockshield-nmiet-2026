import "server-only";
import { GoogleGenAI } from "@google/genai";

let cachedTtsClient: GoogleGenAI | null = null;

function getTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
  }
  return cachedTtsClient;
}

/** Wraps raw 16-bit little-endian mono PCM samples with a standard 44-byte RIFF WAV header. */
export function wrapPcmAsWav(pcm: Buffer, sampleRate = 24_000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function parseSampleRate(mimeType: string | undefined): number {
  const match = mimeType?.match(/rate=(\d+)/i);
  const parsed = match ? Number(match[1]) : NaN;
  return Number.isFinite(parsed) && parsed >= 8000 ? parsed : 24_000;
}

export type TtsResult =
  | { ok: true; audio: Buffer; contentType: string }
  | { ok: false; status: number; reason: string };

function decodeWavPart(part: { data?: string; mimeType?: string } | undefined): TtsResult {
  if (!part?.data) return { ok: false, status: 502, reason: "TTS returned empty audio payload" };
  const raw = Buffer.from(part.data, "base64");
  const isWav = part.mimeType?.toLowerCase().includes("wav") || raw.subarray(0, 4).toString("ascii") === "RIFF";
  const audio = isWav ? raw : wrapPcmAsWav(raw, parseSampleRate(part.mimeType));
  return { ok: true, audio, contentType: "audio/wav" };
}

function classifyTtsError(err: unknown): TtsResult {
  const msg = err instanceof Error ? err.message : "Unknown TTS error";
  if (msg.includes("429")) return { ok: false, status: 429, reason: msg };
  if (msg.toLowerCase().includes("abort") || msg.includes("timed out")) {
    return { ok: false, status: 504, reason: msg };
  }
  return { ok: false, status: 503, reason: msg };
}

/** Synthesizes natural EN/HI/MR speech audio via Gemini TTS under a bounded timeout. */
export async function synthesizeSpeechWav(text: string, timeoutMs = 15_000): Promise<TtsResult> {
  const client = getTtsClient();
  if (!client) return { ok: false, status: 503, reason: "GEMINI_API_KEY not configured" };

  const model = process.env.GEMINI_TTS_MODEL?.trim() || "gemini-3.8-flash-lite-tts";
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("TTS request timed out"));
      }, timeoutMs);
    });

    const response = await Promise.race([
      client.models.generateContent({
        model,
        contents: text,
        config: { abortSignal: controller.signal, responseModalities: ["AUDIO"] },
      }),
      timeoutPromise,
    ]);
    return decodeWavPart(response.candidates?.[0]?.content?.parts?.[0]?.inlineData);
  } catch (err) {
    return classifyTtsError(err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
