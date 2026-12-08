import { afterEach, describe, expect, it, vi } from "vitest";
import * as ttsLib from "@/lib/ai/tts";
import { POST } from "@/app/api/tts/route";

describe("/api/tts & wrapPcmAsWav", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("wraps PCM samples in a valid 44-byte RIFF WAV header", () => {
    const pcm = Buffer.from([1, 0, 2, 0, 3, 0, 4, 0]);
    const wav = ttsLib.wrapPcmAsWav(pcm, 24_000);
    expect(wav.length).toBe(44 + pcm.length);
    expect(wav.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wav.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(wav.readUInt32LE(24)).toBe(24_000);
    expect(wav.readUInt32LE(40)).toBe(pcm.length);
  });

  it("rejects empty text and unsupported languages with 400", async () => {
    const emptyReq = new Request("http://localhost/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.10" },
      body: JSON.stringify({ text: "   ", lang: "mr-IN" }),
    });
    expect((await POST(emptyReq)).status).toBe(400);

    const badLangReq = new Request("http://localhost/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.11" },
      body: JSON.stringify({ text: "Hello", lang: "fr-FR" }),
    });
    expect((await POST(badLangReq)).status).toBe(400);
  });

  it("returns binary audio/wav with no-store headers on valid requests", async () => {
    const mockWav = ttsLib.wrapPcmAsWav(Buffer.alloc(16), 24_000);
    vi.spyOn(ttsLib, "synthesizeSpeechWav").mockResolvedValueOnce({
      ok: true,
      audio: mockWav,
      contentType: "audio/wav",
    });

    const req = new Request("http://localhost/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.12" },
      body: JSON.stringify({ text: "नमस्कार", lang: "mr-IN" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/wav");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(bytes.byteLength).toBe(mockWav.length);
  });
});
