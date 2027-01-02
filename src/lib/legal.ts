/** Placeholders for facts that are not in the repository. Do not invent values. */
export const LEGAL_ENTITY = {
  companyName: "[COMPANY NAME]",
  companyAddress: "[COMPANY ADDRESS]",
  companyNumber: "[COMPANY NUMBER]",
  contactEmail: "[CONTACT EMAIL]",
} as const;

export const LEGAL_PATHS = {
  privacy: "/privacy",
  terms: "/terms",
  cookies: "/cookies",
  dpa: "/dpa",
} as const;

export const LEGAL_PAGE_PATHS = [
  LEGAL_PATHS.privacy,
  LEGAL_PATHS.terms,
  LEGAL_PATHS.cookies,
  LEGAL_PATHS.dpa,
] as const;

/**
 * Third parties that the current main-branch code can send personal data to.
 * Stripe is included because account deletion calls the Stripe API when a secret key is set.
 * Email delivery is not listed: the notifications module has an email channel name, but no email provider.
 */
export const LEGAL_SUBPROCESSORS = [
  {
    id: "vercel",
    name: "Vercel Inc.",
    purposeEn: "Hosts the RedLine application, serverless functions, and request logs.",
    purposeRo: "Găzduiește aplicația RedLine, funcțiile serverless și jurnalele de cereri.",
  },
  {
    id: "neon",
    name: "Neon",
    purposeEn: "PostgreSQL database for accounts, clients, appointments, messages, and transcripts.",
    purposeRo: "Bază de date PostgreSQL pentru conturi, clienți, programări, mesaje și transcrieri.",
  },
  {
    id: "openai",
    name: "OpenAI",
    purposeEn: "Generates AI chat and owner-assistant replies when an OpenAI API key is configured.",
    purposeRo: "Generează răspunsurile AI din chat și din asistentul proprietarului când este configurată o cheie OpenAI.",
  },
  {
    id: "twilio",
    name: "Twilio",
    purposeEn: "Phone AI calls and SMS appointment notifications, using the tenant's Twilio account.",
    purposeRo: "Apeluri Phone AI și notificări SMS pentru programări, folosind contul Twilio al afacerii.",
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs",
    purposeEn: "Text-to-speech audio for Phone AI, using the tenant's ElevenLabs API key.",
    purposeRo: "Audio text-to-speech pentru Phone AI, folosind cheia API ElevenLabs a afacerii.",
  },
  {
    id: "meta",
    name: "Meta Platforms (WhatsApp Cloud API, Facebook, Instagram)",
    purposeEn:
      "WhatsApp Cloud API for messages and notifications. Facebook and Instagram OAuth can start a marketing connection; full token exchange for those two is not completed in this build.",
    purposeRo:
      "WhatsApp Cloud API pentru mesaje și notificări. OAuth Facebook și Instagram poate porni o conexiune de marketing; schimbul complet de tokenuri pentru acestea două nu este finalizat în această versiune.",
  },
  {
    id: "google",
    name: "Google (YouTube and Google Ads)",
    purposeEn: "OAuth and token exchange so a business can connect YouTube or Google Ads.",
    purposeRo: "OAuth și schimb de tokenuri ca o afacere să conecteze YouTube sau Google Ads.",
  },
  {
    id: "tiktok",
    name: "TikTok",
    purposeEn:
      "OAuth can start a TikTok marketing connection. Full token exchange is not completed in this build.",
    purposeRo:
      "OAuth poate porni o conexiune de marketing TikTok. Schimbul complet de tokenuri nu este finalizat în această versiune.",
  },
  {
    id: "kling",
    name: "Kling AI",
    purposeEn: "AI Studio video generation, using the tenant's own Kling API key.",
    purposeRo: "Generare video în AI Studio, folosind cheia API Kling a afacerii.",
  },
  {
    id: "stripe",
    name: "Stripe",
    purposeEn:
      "Used only when STRIPE_SECRET_KEY is configured, to cancel subscriptions before account deletion. Stripe Checkout is not live in this build.",
    purposeRo:
      "Folosit doar când STRIPE_SECRET_KEY este configurat, pentru a anula abonamentele înainte de ștergerea contului. Stripe Checkout nu este activ în această versiune.",
  },
] as const;

export const COOKIE_INVENTORY = [
  {
    name: "redline_session",
    type: "essential",
    durationEn: "14 days",
    durationRo: "14 zile",
    purposeEn: "Keeps a signed-in owner or admin session.",
    purposeRo: "Păstrează sesiunea autentificată a proprietarului sau a administratorului.",
  },
  {
    name: "locale",
    type: "essential",
    durationEn: "1 year",
    durationRo: "1 an",
    purposeEn: "Remembers the EN/RO language choice.",
    purposeRo: "Reține alegerea de limbă EN/RO.",
  },
  {
    name: "oauth_youtube, oauth_google_ads, oauth_facebook, oauth_instagram, oauth_tiktok",
    type: "essential",
    durationEn: "Short-lived, until the OAuth callback finishes",
    durationRo: "Durată scurtă, până se încheie callback-ul OAuth",
    purposeEn: "Protects marketing OAuth against cross-site request forgery.",
    purposeRo: "Protejează OAuth-ul de marketing împotriva CSRF.",
  },
  {
    name: "redline_cookie_consent",
    type: "essential",
    durationEn: "1 year",
    durationRo: "1 an",
    purposeEn: "Stores the cookie choice: essential only, or all.",
    purposeRo: "Păstrează alegerea pentru cookie-uri: doar esențiale, sau toate.",
  },
] as const;

export const LOCAL_STORAGE_INVENTORY = [
  {
    name: "widget visitor key",
    purposeEn: "Lets the website chat recognise the same visitor in that browser.",
    purposeRo: "Permite chatului de pe site să recunoască același vizitator în acel browser.",
  },
  {
    name: "owner chat panel",
    purposeEn: "Remembers whether the dashboard owner-chat panel is open.",
    purposeRo: "Reține dacă panoul de chat al proprietarului din dashboard este deschis.",
  },
  {
    name: "onboarding progress",
    purposeEn: "Keeps unfinished setup answers in the browser if the network save is delayed.",
    purposeRo: "Păstrează răspunsurile de configurare neterminate în browser dacă salvarea în rețea întârzie.",
  },
] as const;
