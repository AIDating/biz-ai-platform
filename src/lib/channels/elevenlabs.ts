import { fetchBounded, type HttpFetcher } from "@/lib/channels/fetch-bounded";

/** Spoken reply during a live call. Short enough that Twilio still gets TwiML if this fails. */
export const ELEVENLABS_CALL_TIMEOUT_MS = 6500;

export const ELEVENLABS_VOICE_ID = /^[A-Za-z0-9]{10,40}$/;

const MAX_TTS_BYTES = 1_500_000;

export type SpeechAudio =
  | { ok: true; audio: Buffer; contentType: string }
  | { ok: false; code: "timeout" | "unauthorized" | "not_found" | "invalid" | "error" };

/**
 * Turns the agent reply into an mp3 with the tenant's own ElevenLabs key.
 * Any failure is a normal result so the caller can fall back to Twilio <Say>.
 */
export async function synthesizeElevenLabs(input: {
  apiKey: string;
  voiceId: string;
  text: string;
  timeoutMs?: number;
  fetcher?: HttpFetcher;
}): Promise<SpeechAudio> {
  const apiKey = input.apiKey.trim();
  const voiceId = input.voiceId.trim();
  const text = input.text.trim().slice(0, 1200);
  if (!apiKey || !text) return { ok: false, code: "error" };
  if (!ELEVENLABS_VOICE_ID.test(voiceId)) return { ok: false, code: "invalid" };

  const fetcher = input.fetcher ?? fetch;
  const result = await fetchBounded(
    fetcher,
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
      }),
    },
    input.timeoutMs ?? ELEVENLABS_CALL_TIMEOUT_MS,
  );
  if (result.timeout) return { ok: false, code: "timeout" };
  if (!("response" in result)) return { ok: false, code: "error" };
  const response = result.response;
  if (response.status === 401 || response.status === 403) return { ok: false, code: "unauthorized" };
  if (response.status === 404) return { ok: false, code: "not_found" };
  if (!response.ok) return { ok: false, code: "error" };
  const audio = Buffer.from(await response.arrayBuffer());
  if (audio.length < 32 || audio.length > MAX_TTS_BYTES) return { ok: false, code: "error" };
  const contentType = response.headers.get("content-type") || "audio/mpeg";
  return { ok: true, audio, contentType };
}
