import type { Dictionary } from "@/i18n/ro";
import type { ElevenLabsTestResult, PhoneTestResult, WhatsAppTestResult } from "@/lib/channels/connection-test";

export type ConnectionCopy = {
  access: Dictionary["channels"]["testAccess"];
  whatsapp: Dictionary["whatsapp"]["test"];
  phone: Dictionary["phoneAi"]["test"];
  elevenLabs: Dictionary["phoneAi"]["elevenLabs"]["test"];
};

export function connectionCopy(dict: Dictionary): ConnectionCopy {
  return {
    access: dict.channels.testAccess,
    whatsapp: dict.whatsapp.test,
    phone: dict.phoneAi.test,
    elevenLabs: dict.phoneAi.elevenLabs.test,
  };
}

function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

export function describeWhatsAppTest(copy: ConnectionCopy["whatsapp"], result: WhatsAppTestResult) {
  if (result.code === "connected") {
    return fill(copy.connected, {
      phone: result.displayPhoneNumber || copy.unknownPhone,
      name: result.verifiedName || copy.unknownName,
    });
  }
  if (result.code === "missing") return copy.missing;
  if (result.code === "unauthorized") return copy.unauthorized;
  if (result.code === "not_found") return copy.notFound;
  if (result.code === "timeout") return copy.timeout;
  if (result.code === "invalid") return copy.invalid;
  return copy.error;
}

export function describeElevenLabsTest(copy: ConnectionCopy["elevenLabs"], result: ElevenLabsTestResult) {
  if (result.code === "connected") return fill(copy.connected, { name: result.voiceName || copy.unknownVoice });
  if (result.code === "skipped") return copy.skipped;
  if (result.code === "incomplete") return copy.incomplete;
  if (result.code === "unauthorized") return copy.unauthorized;
  if (result.code === "not_found") return copy.notFound;
  if (result.code === "timeout") return copy.timeout;
  if (result.code === "invalid") return copy.invalid;
  return copy.error;
}

export function describePhoneTest(copy: ConnectionCopy, result: PhoneTestResult) {
  const twilio = result.twilio;
  let message: string;
  if (twilio.code === "connected") {
    message = fill(copy.phone.connected, {
      name: twilio.friendlyName || copy.phone.unknownAccount,
      status: twilio.accountStatus || copy.phone.unknownStatus,
    });
    const number = twilio.phoneNumber;
    if (twilio.phoneNumberStatus === "voice") message = `${message} ${fill(copy.phone.numberVoice, { number })}`;
    if (twilio.phoneNumberStatus === "no_voice") message = `${message} ${fill(copy.phone.numberNoVoice, { number })}`;
    if (twilio.phoneNumberStatus === "missing") message = `${message} ${fill(copy.phone.numberMissing, { number })}`;
    if (twilio.phoneNumberStatus === "invalid") message = `${message} ${copy.phone.numberInvalid}`;
    if (twilio.phoneNumberStatus === "timeout") message = `${message} ${copy.phone.numberTimeout}`;
    if (twilio.phoneNumberStatus === "error") message = `${message} ${copy.phone.numberError}`;
  } else if (twilio.code === "missing") message = copy.phone.missing;
  else if (twilio.code === "unauthorized") message = copy.phone.unauthorized;
  else if (twilio.code === "not_found") message = copy.phone.notFound;
  else if (twilio.code === "timeout") message = copy.phone.timeout;
  else if (twilio.code === "invalid") message = copy.phone.invalid;
  else message = copy.phone.error;

  return {
    message,
    elevenLabsMessage: describeElevenLabsTest(copy.elevenLabs, result.elevenLabs),
  };
}
