import { formatDay, formatTime } from "@/lib/time";
import type { NotificationEvent, NotificationLanguage } from "@/lib/notifications/config";

export type AppointmentEmailInput = {
  event: NotificationEvent;
  language: NotificationLanguage;
  businessName: string;
  service: string;
  workerName?: string;
  startsAt: Date;
  timeZone: string;
  clientName?: string;
};

export type TrialEmailKind = "trial_ending" | "trial_ended";

export type TrialEmailInput = {
  kind: TrialEmailKind;
  language: NotificationLanguage;
  businessName: string;
  billingUrl: string;
  trialEndsAt: Date;
  timeZone: string;
};

export type RenderedEmail = {
  subject: string;
  html: string;
  text: string;
};

export function escapeHtml(value: string): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function languageOf(value: NotificationLanguage): NotificationLanguage {
  return value === "en" ? "en" : "ro";
}

function businessLabel(name: string, language: NotificationLanguage): string {
  const trimmed = name.trim();
  if (trimmed) return trimmed;
  return language === "en" ? "the business" : "afacere";
}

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

function greeting(clientName: string | undefined, language: NotificationLanguage): string {
  const name = String(clientName ?? "").trim();
  if (language === "en") return name ? `Hello ${name},` : "Hello,";
  return name ? `Bună ziua, ${name},` : "Bună ziua,";
}

function wrapHtml(input: {
  language: NotificationLanguage;
  businessName: string;
  heading: string;
  paragraphs: string[];
  cta?: { href: string; label: string };
}): string {
  const lang = input.language === "en" ? "en" : "ro";
  const business = escapeHtml(input.businessName);
  const heading = escapeHtml(input.heading);
  const body = input.paragraphs
    .map((paragraph) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#1b1f2a;">${escapeHtml(paragraph)}</p>`)
    .join("");
  const cta = input.cta
    ? `<p style="margin:24px 0 0;"><a href="${escapeHtml(input.cta.href)}" style="display:inline-block;background:#e10600;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:600;">${escapeHtml(input.cta.label)}</a></p>`
    : "";
  const footer =
    lang === "en"
      ? `This message was sent by ${business}.`
      : `Acest mesaj a fost trimis de ${business}.`;

  return `<!DOCTYPE html>
<html lang="${lang}">
  <body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f5f7;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e6e8ee;">
            <tr>
              <td style="background:#0b0f19;padding:20px 24px;">
                <p style="margin:0;color:#e10600;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;">RedLine</p>
                <p style="margin:6px 0 0;color:#ffffff;font-size:22px;font-weight:700;">${business}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0b0f19;">${heading}</h1>
                ${body}
                ${cta}
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 20px;color:#667085;font-size:12px;line-height:1.5;">${footer}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function appointmentCopy(input: AppointmentEmailInput): { subject: string; heading: string; paragraphs: string[] } {
  const language = languageOf(input.language);
  const business = businessLabel(input.businessName, language);
  const when = `${formatDay(input.startsAt, input.timeZone, language)}, ${formatTime(input.startsAt, input.timeZone, language)}`;
  const service = serviceLabel(input.service, language);
  const worker = workerClause(input.workerName, language);
  const hello = greeting(input.clientName, language);

  if (language === "en") {
    switch (input.event) {
      case "created":
        return {
          subject: `${business}: booking received`,
          heading: "Your booking is saved",
          paragraphs: [
            hello,
            `${business} saved your booking for ${service}${worker} on ${when}.`,
            "You will receive another message if the appointment is confirmed or changed.",
          ],
        };
      case "confirmed":
        return {
          subject: `${business}: appointment confirmed`,
          heading: "Your appointment is confirmed",
          paragraphs: [hello, `${business} confirmed your appointment for ${service}${worker} on ${when}.`],
        };
      case "reminder_24h":
        return {
          subject: `${business}: appointment reminder`,
          heading: "Reminder for tomorrow",
          paragraphs: [hello, `This is a reminder that ${service}${worker} is scheduled for ${when}.`],
        };
      case "reminder_2h":
        return {
          subject: `${business}: appointment starts soon`,
          heading: "Your appointment starts in about 2 hours",
          paragraphs: [hello, `${service}${worker} starts at ${when}.`],
        };
      case "cancelled":
        return {
          subject: `${business}: appointment cancelled`,
          heading: "Your appointment was cancelled",
          paragraphs: [hello, `The appointment for ${service}${worker} on ${when} was cancelled.`],
        };
    }
  }

  switch (input.event) {
    case "created":
      return {
        subject: `${business}: programare înregistrată`,
        heading: "Programarea dumneavoastră a fost salvată",
        paragraphs: [
          hello,
          `${business} a înregistrat programarea pentru ${service}${worker} pe ${when}.`,
          "Veți primi un alt mesaj dacă programarea este confirmată sau modificată.",
        ],
      };
    case "confirmed":
      return {
        subject: `${business}: programare confirmată`,
        heading: "Programarea dumneavoastră este confirmată",
        paragraphs: [hello, `${business} a confirmat programarea pentru ${service}${worker} din ${when}.`],
      };
    case "reminder_24h":
      return {
        subject: `${business}: reamintire programare`,
        heading: "Reamintire pentru mâine",
        paragraphs: [hello, `Vă reamintim că ${service}${worker} este programată pe ${when}.`],
      };
    case "reminder_2h":
      return {
        subject: `${business}: programarea începe în curând`,
        heading: "Programarea începe în aproximativ 2 ore",
        paragraphs: [hello, `${service}${worker} începe la ${when}.`],
      };
    case "cancelled":
      return {
        subject: `${business}: programare anulată`,
        heading: "Programarea a fost anulată",
        paragraphs: [hello, `Programarea pentru ${service}${worker} din ${when} a fost anulată.`],
      };
  }
}

/** HTML + text appointment email in the tenant language, branded with the business name. */
export function buildAppointmentEmail(input: AppointmentEmailInput): RenderedEmail {
  const language = languageOf(input.language);
  const copy = appointmentCopy(input);
  const business = businessLabel(input.businessName, language);
  return {
    subject: copy.subject,
    text: copy.paragraphs.join("\n\n"),
    html: wrapHtml({
      language,
      businessName: business,
      heading: copy.heading,
      paragraphs: copy.paragraphs,
    }),
  };
}

function trialCopy(input: TrialEmailInput): {
  subject: string;
  heading: string;
  paragraphs: string[];
  cta: string;
} {
  const language = languageOf(input.language);
  const business = businessLabel(input.businessName, language);
  const ends = `${formatDay(input.trialEndsAt, input.timeZone, language)}, ${formatTime(input.trialEndsAt, input.timeZone, language)}`;

  if (language === "en") {
    if (input.kind === "trial_ending") {
      return {
        subject: `${business}: your RedLine trial ends soon`,
        heading: "Your free trial ends in 2 days",
        paragraphs: [
          `The 7-day trial for ${business} ends on ${ends}.`,
          "Choose a plan on the billing page to keep bookings, the AI receptionist, and notifications running.",
        ],
        cta: "Open billing",
      };
    }
    return {
      subject: `${business}: your RedLine trial has ended`,
      heading: "Your free trial has ended",
      paragraphs: [
        `The 7-day trial for ${business} ended on ${ends}.`,
        "Open billing to upgrade to Business or Premium and keep the account active.",
      ],
      cta: "Upgrade on billing",
    };
  }

  if (input.kind === "trial_ending") {
    return {
      subject: `${business}: perioada de probă RedLine se încheie curând`,
      heading: "Perioada de probă se încheie în 2 zile",
      paragraphs: [
        `Perioada de 7 zile pentru ${business} se încheie pe ${ends}.`,
        "Alegeți un plan din pagina de facturare ca să păstrați programările, recepția AI și notificările.",
      ],
      cta: "Deschideți facturarea",
    };
  }
  return {
    subject: `${business}: perioada de probă RedLine s-a încheiat`,
    heading: "Perioada de probă s-a încheiat",
    paragraphs: [
      `Perioada de 7 zile pentru ${business} s-a încheiat pe ${ends}.`,
      "Deschideți facturarea pentru a trece la Business sau Premium și a păstra contul activ.",
    ],
      cta: "Deschideți facturarea",
  };
}

/** Owner trial email pointing at the upgrade/billing page. */
export function buildTrialEmail(input: TrialEmailInput): RenderedEmail {
  const language = languageOf(input.language);
  const copy = trialCopy(input);
  const business = businessLabel(input.businessName, language);
  return {
    subject: copy.subject,
    text: `${copy.paragraphs.join("\n\n")}\n\n${input.billingUrl}`,
    html: wrapHtml({
      language,
      businessName: business,
      heading: copy.heading,
      paragraphs: copy.paragraphs,
      cta: { href: input.billingUrl, label: copy.cta },
    }),
  };
}
