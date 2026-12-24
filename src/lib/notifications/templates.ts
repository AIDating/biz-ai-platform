import { formatDay, formatTime } from "@/lib/time";
import type { NotificationEvent, NotificationLanguage } from "@/lib/notifications/config";

export type NotificationTemplateInput = {
  event: NotificationEvent;
  language: NotificationLanguage;
  businessName: string;
  service: string;
  workerName?: string;
  startsAt: Date;
  timeZone: string;
  clientName?: string;
};

function serviceLabel(service: string, language: NotificationLanguage): string {
  const trimmed = service.trim();
  if (trimmed) return trimmed;
  return language === "en" ? "your appointment" : "programarea dumneavoastră";
}

function workerClause(workerName: string | undefined, language: NotificationLanguage): string {
  const name = String(workerName ?? "").trim();
  if (!name) return "";
  return language === "en" ? ` with ${name}` : ` cu ${name}`;
}

/** Builds the free-text body used for WhatsApp (inside the 24h window) and SMS. */
export function buildNotificationMessage(input: NotificationTemplateInput): string {
  const language = input.language === "en" ? "en" : "ro";
  const business = input.businessName.trim() || (language === "en" ? "the business" : "afacere");
  const when = `${formatDay(input.startsAt, input.timeZone, language)}, ${formatTime(input.startsAt, input.timeZone, language)}`;
  const service = serviceLabel(input.service, language);
  const worker = workerClause(input.workerName, language);

  if (language === "en") {
    switch (input.event) {
      case "created":
        return `${business}: your booking for ${service}${worker} is saved for ${when}. Reply STOP to opt out.`;
      case "confirmed":
        return `${business}: your appointment for ${service}${worker} on ${when} is confirmed. Reply STOP to opt out.`;
      case "reminder_24h":
        return `${business}: reminder — ${service}${worker} is tomorrow, ${when}. Reply STOP to opt out.`;
      case "reminder_2h":
        return `${business}: reminder — ${service}${worker} starts in about 2 hours (${when}). Reply STOP to opt out.`;
      case "cancelled":
        return `${business}: your appointment for ${service}${worker} on ${when} was cancelled. Reply STOP to opt out.`;
    }
  }

  switch (input.event) {
    case "created":
      return `${business}: programarea pentru ${service}${worker} este înregistrată pe ${when}. Răspundeți STOP pentru dezabonare.`;
    case "confirmed":
      return `${business}: programarea pentru ${service}${worker} din ${when} este confirmată. Răspundeți STOP pentru dezabonare.`;
    case "reminder_24h":
      return `${business}: reamintire — ${service}${worker} este mâine, ${when}. Răspundeți STOP pentru dezabonare.`;
    case "reminder_2h":
      return `${business}: reamintire — ${service}${worker} începe în aproximativ 2 ore (${when}). Răspundeți STOP pentru dezabonare.`;
    case "cancelled":
      return `${business}: programarea pentru ${service}${worker} din ${when} a fost anulată. Răspundeți STOP pentru dezabonare.`;
  }
}

export function optOutConfirmationMessage(language: NotificationLanguage, optedOut: boolean): string {
  if (language === "en") {
    return optedOut
      ? "You are unsubscribed from automatic appointment messages. Reply START to opt back in."
      : "Automatic appointment messages are on again. Reply STOP to opt out.";
  }
  return optedOut
    ? "Ați fost dezabonat de la mesajele automate de programare. Trimiteți START sau ABONARE pentru a le reactiva."
    : "Mesajele automate de programare sunt din nou active. Trimiteți STOP pentru dezabonare.";
}
