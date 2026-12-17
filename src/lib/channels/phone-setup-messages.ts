import type { Dictionary } from "@/i18n/ro";
import type {
  ElevenLabsVoicesResult,
  ListedVoice,
  TwilioListedNumber,
  TwilioNumbersResult,
  TwilioWebhookResult,
} from "@/lib/channels/phone-setup";

export type PhoneSetupCopy = {
  access: Dictionary["channels"]["setupAccess"];
  easy: Dictionary["phoneAi"]["easy"];
  voices: Pick<
    Dictionary["phoneAi"]["elevenLabs"],
    "voicesLoaded" | "voicesEmpty" | "voicesMissing" | "voicesUnauthorized" | "voicesTimeout" | "voicesError"
  >;
};

export function phoneSetupCopy(dict: Dictionary): PhoneSetupCopy {
  const voices = dict.phoneAi.elevenLabs;
  return {
    access: dict.channels.setupAccess,
    easy: dict.phoneAi.easy,
    voices: {
      voicesLoaded: voices.voicesLoaded,
      voicesEmpty: voices.voicesEmpty,
      voicesMissing: voices.voicesMissing,
      voicesUnauthorized: voices.voicesUnauthorized,
      voicesTimeout: voices.voicesTimeout,
      voicesError: voices.voicesError,
    },
  };
}

function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

export type NumbersResponse = {
  ok: boolean;
  code: string;
  message: string;
  numbers: TwilioListedNumber[];
};

export type WebhookResponse = {
  ok: boolean;
  code: string;
  message: string;
};

export type VoicesResponse = {
  ok: boolean;
  code: string;
  message: string;
  voices: ListedVoice[];
};

export function describeTwilioNumbers(copy: PhoneSetupCopy, result: TwilioNumbersResult): NumbersResponse {
  const easy = copy.easy;
  if (result.code === "connected") {
    const count = String(result.numbers.length);
    return {
      ok: true,
      code: "connected",
      message: result.numbers.length === 0 ? easy.numbersEmpty : fill(easy.numbersLoaded, { count }),
      numbers: result.numbers,
    };
  }
  const message =
    result.code === "missing"
      ? easy.numbersMissing
      : result.code === "unauthorized"
        ? easy.numbersUnauthorized
        : result.code === "invalid"
          ? easy.numbersInvalid
          : result.code === "timeout"
            ? easy.numbersTimeout
            : easy.numbersError;
  return { ok: false, code: result.code, message, numbers: [] };
}

export function describeTwilioWebhook(copy: PhoneSetupCopy, result: TwilioWebhookResult): WebhookResponse {
  const easy = copy.easy;
  if (result.code === "configured") {
    return {
      ok: true,
      code: "configured",
      message: fill(easy.webhookDone, { number: result.phoneNumber || easy.webhookNumberFallback }),
    };
  }
  const message =
    result.code === "missing"
      ? easy.webhookMissing
      : result.code === "unauthorized"
        ? easy.webhookUnauthorized
        : result.code === "invalid"
          ? easy.webhookInvalid
          : result.code === "not_found"
            ? easy.webhookNotFound
            : result.code === "timeout"
              ? easy.webhookTimeout
              : easy.webhookError;
  return { ok: false, code: result.code, message };
}

export function describeElevenLabsVoices(copy: PhoneSetupCopy, result: ElevenLabsVoicesResult): VoicesResponse {
  const voices = copy.voices;
  if (result.code === "connected") {
    const count = String(result.voices.length);
    return {
      ok: true,
      code: "connected",
      message: result.voices.length === 0 ? voices.voicesEmpty : fill(voices.voicesLoaded, { count }),
      voices: result.voices,
    };
  }
  const message =
    result.code === "missing"
      ? voices.voicesMissing
      : result.code === "unauthorized"
        ? voices.voicesUnauthorized
        : result.code === "timeout"
          ? voices.voicesTimeout
          : voices.voicesError;
  return { ok: false, code: result.code, message, voices: [] };
}
