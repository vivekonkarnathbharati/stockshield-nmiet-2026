import { afterEach, describe, expect, it, vi } from "vitest";

const generateContentMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL" },
  GoogleGenAI: class {
    models = { generateContent: generateContentMock };
  },
}));

describe("callGeminiWithTimeout", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("passes config.abortSignal and aborts in-flight requests on timeout", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    let capturedSignal: AbortSignal | undefined;

    generateContentMock.mockImplementation(
      (req: { config?: { abortSignal?: AbortSignal } }) =>
        new Promise((_resolve, reject) => {
          capturedSignal = req.config?.abortSignal;
          capturedSignal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );

    const { callGeminiWithTimeout } = await import("@/lib/ai/client");
    const res = await callGeminiWithTimeout("test prompt", 20, true);

    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(true);
    expect(res).toEqual({
      ok: false,
      reason: "Gemini request timed out — deterministic fallback used",
    });
  });
});
