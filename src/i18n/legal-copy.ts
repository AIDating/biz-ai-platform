import type { Locale } from "@/i18n/locale";
import { LEGAL_ENTITY } from "@/lib/legal";

const e = LEGAL_ENTITY;

export type LegalSection = {
  heading: string;
  paragraphs: string[];
};

export type LegalDocument = {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

export type LegalUiCopy = {
  lawyerNote: string;
  footerNavLabel: string;
  privacy: string;
  terms: string;
  cookies: string;
  dpa: string;
  cookieSettings: string;
  bannerTitle: string;
  bannerBody: string;
  acceptAll: string;
  essentialOnly: string;
  cookiePolicyLink: string;
  signupAcceptBefore: string;
  signupAcceptAnd: string;
  signupAcceptAfter: string;
  legalRequired: string;
  subprocessorsHeading: string;
  cookiesTableHeading: string;
  storageTableHeading: string;
  colName: string;
  colPurpose: string;
  colDuration: string;
  colType: string;
  essential: string;
};

const uiEn: LegalUiCopy = {
  lawyerNote:
    "These texts are a working draft for GDPR basics. They must be reviewed by a qualified lawyer before they are treated as final legal terms. Replace every placeholder in square brackets with the real company details.",
  footerNavLabel: "Legal",
  privacy: "Privacy Policy",
  terms: "Terms of Service",
  cookies: "Cookie Policy",
  dpa: "Data Processing Agreement",
  cookieSettings: "Cookie settings",
  bannerTitle: "Cookies on RedLine",
  bannerBody:
    "We use essential cookies to sign you in, remember language, and keep this choice. Optional analytics cookies stay off unless you accept them. RedLine does not load analytics scripts today.",
  acceptAll: "Accept all",
  essentialOnly: "Essential only",
  cookiePolicyLink: "Cookie Policy",
  signupAcceptBefore: "I accept the",
  signupAcceptAnd: "and the",
  signupAcceptAfter: ".",
  legalRequired: "Accept the Terms of Service and Privacy Policy to create an account.",
  subprocessorsHeading: "Sub-processors used by the current product",
  cookiesTableHeading: "Cookies RedLine sets",
  storageTableHeading: "Browser storage that is not a cookie",
  colName: "Name",
  colPurpose: "Purpose",
  colDuration: "Duration",
  colType: "Type",
  essential: "Essential",
};

const uiRo: LegalUiCopy = {
  lawyerNote:
    "Aceste texte sunt un proiect de lucru pentru bazele GDPR. Trebuie revizuite de un avocat calificat înainte să fie tratate ca termeni juridici finali. Înlocuiți fiecare substituent din paranteze drepte cu datele reale ale firmei.",
  footerNavLabel: "Legal",
  privacy: "Politica de confidențialitate",
  terms: "Termeni și condiții",
  cookies: "Politica de cookie-uri",
  dpa: "Acord de prelucrare a datelor",
  cookieSettings: "Setări cookie-uri",
  bannerTitle: "Cookie-uri pe RedLine",
  bannerBody:
    "Folosim cookie-uri esențiale pentru autentificare, limbă și memorarea acestei alegeri. Cookie-urile opționale de analiză rămân oprite până le acceptați. RedLine nu încarcă scripturi de analiză în prezent.",
  acceptAll: "Accept toate",
  essentialOnly: "Doar esențiale",
  cookiePolicyLink: "Politica de cookie-uri",
  signupAcceptBefore: "Accept",
  signupAcceptAnd: "și",
  signupAcceptAfter: ".",
  legalRequired: "Acceptați Termenii și Politica de confidențialitate ca să creați un cont.",
  subprocessorsHeading: "Subîmputerniciți folosiți de produsul actual",
  cookiesTableHeading: "Cookie-uri setate de RedLine",
  storageTableHeading: "Stocare în browser care nu este cookie",
  colName: "Nume",
  colPurpose: "Scop",
  colDuration: "Durată",
  colType: "Tip",
  essential: "Esențial",
};

const privacyEn: LegalDocument = {
  title: "Privacy Policy",
  updated: "Last updated: 2 January 2027",
  intro: `This Privacy Policy explains how ${e.companyName} ("RedLine", "we") processes personal data when businesses and their customers use the RedLine service.`,
  sections: [
    {
      heading: "Who we are",
      paragraphs: [
        `${e.companyName}, company number ${e.companyNumber}, with registered address ${e.companyAddress}, operates RedLine from the United Kingdom.`,
        `Contact for privacy requests: ${e.contactEmail}.`,
        "For account holders (business owners), RedLine acts as a controller of account, billing, and service-operation data. For the business's own clients (for example patients of a dental clinic), the business is the controller and RedLine is the processor. That processor role is described in the Data Processing Agreement.",
      ],
    },
    {
      heading: "Whose data we process",
      paragraphs: [
        "Business account data: owner name, email, password hash, business name, plan, and setup answers.",
        "End-customer data entered by the business or by the customer: names, phone numbers, email addresses, appointment times, WhatsApp and SMS message content, website-chat messages, and AI chat or call transcripts.",
        "Technical data: session cookies, language preference, IP address used for rate limiting, and operational logs needed to run the service.",
      ],
    },
    {
      heading: "Why we process data and the legal bases",
      paragraphs: [
        "To create and run the business account, provide the dashboard, widget, bookings, and channels: contract (UK GDPR Article 6(1)(b)).",
        "To keep the service secure, prevent abuse, and keep records of Terms and Privacy acceptance: legitimate interests (Article 6(1)(f)).",
        "To send service messages the business configures, such as appointment reminders: the business's instructions as controller, typically contract or legitimate interests of the business.",
        "Optional analytics cookies, if they are added later, will run only with consent (Article 6(1)(a) and PECR). No analytics scripts load in the current product.",
      ],
    },
    {
      heading: "Processors and other recipients",
      paragraphs: [
        "We use only the third parties that the current code can call. The list is on the Data Processing Agreement page and includes Vercel, Neon, OpenAI, Twilio, ElevenLabs, Meta (WhatsApp, and Facebook/Instagram connection), Google (YouTube and Google Ads), TikTok (connection start), Kling AI, and Stripe when a Stripe secret key is configured.",
        "A business's own Twilio, ElevenLabs, WhatsApp, Kling, or advertising accounts are connected with that business's credentials. Those providers also receive data under the business's relationship with them.",
        "We do not sell personal data.",
      ],
    },
    {
      heading: "International transfers",
      paragraphs: [
        "RedLine is UK-operated. Some processors may process data outside the UK or EEA, including in the United States. Where that happens, we rely on the UK International Data Transfer Agreement, the UK Addendum to the EU Standard Contractual Clauses, or another lawful transfer tool, as applicable.",
      ],
    },
    {
      heading: "How long we keep data",
      paragraphs: [
        "Account, client, conversation, message, and appointment records are kept while the business account exists, unless the business deletes them sooner.",
        "When an owner deletes the account, RedLine deletes the tenant and the business-owned rows that cascade from it.",
        "Sessions last 14 days. The language cookie and the cookie-consent cookie last one year.",
        "A three-month appointment retention period is planned and is not live in the current product. Until that change ships, appointments stay until the business or the account deletion removes them.",
      ],
    },
    {
      heading: "Your rights",
      paragraphs: [
        "Under UK GDPR you may ask for access, correction, deletion, restriction, objection, and portability, and you may withdraw consent where processing is based on consent.",
        `Account holders can contact ${e.contactEmail}. End customers of a clinic or other business should contact that business first, because the business is the controller of their records. RedLine will help the business respond.`,
        "You may complain to the UK Information Commissioner's Office (ICO). If you are in Romania or elsewhere in the EEA, you may also contact your local supervisory authority.",
      ],
    },
    {
      heading: "Cookies",
      paragraphs: [
        "Essential cookies are described in the Cookie Policy. You can change your cookie choice at any time with the Cookie settings link in the footer.",
      ],
    },
  ],
};

const privacyRo: LegalDocument = {
  title: "Politica de confidențialitate",
  updated: "Ultima actualizare: 2 ianuarie 2027",
  intro: `Această Politică de confidențialitate explică modul în care ${e.companyName} („RedLine”, „noi”) prelucrează datele cu caracter personal când afacerile și clienții lor folosesc serviciul RedLine.`,
  sections: [
    {
      heading: "Cine suntem",
      paragraphs: [
        `${e.companyName}, număr de înregistrare ${e.companyNumber}, cu sediul la ${e.companyAddress}, operează RedLine din Regatul Unit.`,
        `Contact pentru cereri de confidențialitate: ${e.contactEmail}.`,
        "Pentru titularii de cont (proprietarii afacerilor), RedLine este operator pentru datele de cont, facturare și funcționare a serviciului. Pentru clienții afacerii (de exemplu pacienții unei clinici dentare), afacerea este operatorul, iar RedLine este persoana împuternicită. Acest rol este descris în Acordul de prelucrare a datelor.",
      ],
    },
    {
      heading: "Ale cui date le prelucrăm",
      paragraphs: [
        "Datele contului de afaceri: numele proprietarului, email, hash-ul parolei, numele afacerii, planul și răspunsurile de configurare.",
        "Datele clienților finali introduse de afacere sau de client: nume, telefoane, emailuri, ore de programare, conținut WhatsApp și SMS, mesaje din chatul de pe site și transcrieri AI din chat sau apeluri.",
        "Date tehnice: cookie-uri de sesiune, preferința de limbă, adresa IP folosită pentru limitarea cererilor și jurnale operaționale necesare rulării serviciului.",
      ],
    },
    {
      heading: "De ce prelucrăm datele și temeiurile legale",
      paragraphs: [
        "Pentru crearea și rularea contului, dashboardului, widgetului, programărilor și canalelor: contract (UK GDPR art. 6(1)(b)).",
        "Pentru securitatea serviciului, prevenirea abuzului și păstrarea dovezii acceptării Termenilor și Politicii de confidențialitate: interes legitim (art. 6(1)(f)).",
        "Pentru mesajele de serviciu configurate de afacere, cum ar fi reminderele de programare: instrucțiunile afacerii ca operator, de regulă contract sau interes legitim al afacerii.",
        "Cookie-urile opționale de analiză, dacă vor fi adăugate ulterior, vor rula numai cu consimțământ (art. 6(1)(a) și PECR). În produsul actual nu se încarcă scripturi de analiză.",
      ],
    },
    {
      heading: "Persoane împuternicite și alți destinatari",
      paragraphs: [
        "Folosim doar terții pe care codul actual îi poate apela. Lista este pe pagina Acordului de prelucrare a datelor și include Vercel, Neon, OpenAI, Twilio, ElevenLabs, Meta (WhatsApp și conectarea Facebook/Instagram), Google (YouTube și Google Ads), TikTok (pornirea conectării), Kling AI și Stripe când este configurată o cheie secretă Stripe.",
        "Conturile Twilio, ElevenLabs, WhatsApp, Kling sau de publicitate ale afacerii se conectează cu datele acelei afaceri. Acești furnizori primesc date și în relația afacerii cu ei.",
        "Nu vindem date cu caracter personal.",
      ],
    },
    {
      heading: "Transferuri internaționale",
      paragraphs: [
        "RedLine este operat din Regatul Unit. Unele persoane împuternicite pot prelucra date în afara UK sau SEE, inclusiv în Statele Unite. În acest caz folosim UK International Data Transfer Agreement, addendumul UK la clauzele contractuale standard UE sau un alt instrument legal de transfer, după caz.",
      ],
    },
    {
      heading: "Cât timp păstrăm datele",
      paragraphs: [
        "Înregistrările de cont, clienți, conversații, mesaje și programări se păstrează cât timp există contul afacerii, dacă afacerea nu le șterge mai devreme.",
        "Când proprietarul șterge contul, RedLine șterge tenantul și rândurile afacerii care se șterg în cascadă.",
        "Sesiunile durează 14 zile. Cookie-ul de limbă și cookie-ul de consimțământ durează un an.",
        "O perioadă de retenție de trei luni pentru programări este planificată și nu este activă în produsul actual. Până la acea modificare, programările rămân până când afacerea sau ștergerea contului le elimină.",
      ],
    },
    {
      heading: "Drepturile dumneavoastră",
      paragraphs: [
        "Conform UK GDPR puteți cere acces, rectificare, ștergere, restricționare, opoziție și portabilitate și puteți retrage consimțământul când prelucrarea se bazează pe consimțământ.",
        `Titularii de cont pot scrie la ${e.contactEmail}. Clienții unei clinici sau ai altei afaceri trebuie să contacteze mai întâi acea afacere, pentru că ea este operatorul fișelor lor. RedLine va ajuta afacerea să răspundă.`,
        "Puteți depune o plângere la Information Commissioner's Office (ICO) din UK. Dacă sunteți în România sau în altă țară din SEE, puteți contacta și autoritatea locală de supraveghere.",
      ],
    },
    {
      heading: "Cookie-uri",
      paragraphs: [
        "Cookie-urile esențiale sunt descrise în Politica de cookie-uri. Puteți schimba oricând alegerea din linkul Setări cookie-uri din subsol.",
      ],
    },
  ],
};

const termsEn: LegalDocument = {
  title: "Terms of Service",
  updated: "Last updated: 2 January 2027",
  intro: `These Terms govern use of RedLine, operated by ${e.companyName}. By creating an account you agree to these Terms and to the Privacy Policy.`,
  sections: [
    {
      heading: "The service",
      paragraphs: [
        "RedLine is a multi-tenant desk for a business: AI chat, website widget, bookings, and optional WhatsApp, SMS, Phone AI, marketing connections, and AI Studio.",
        "Plans and prices shown on the homepage apply. Payment collection through Stripe Checkout is not live in this build.",
      ],
    },
    {
      heading: "Accounts",
      paragraphs: [
        "You must give accurate account details and keep your password confidential.",
        "You must accept these Terms and the Privacy Policy at signup. We store the time of that acceptance.",
        "You are responsible for activity under your account.",
      ],
    },
    {
      heading: "Business customer data",
      paragraphs: [
        "If you use RedLine to handle your clients' personal data, you are the controller of that data and RedLine is the processor. The Data Processing Agreement applies.",
        "You must have a lawful basis to collect client names, phones, appointments, and messages, and to send WhatsApp or SMS notices.",
      ],
    },
    {
      heading: "Acceptable use",
      paragraphs: [
        "Do not misuse the service, attempt to access another tenant's data, send unlawful messages, or use the AI features to harm people.",
        "Demo accounts published on the login page must not be deleted.",
      ],
    },
    {
      heading: "Third-party channels",
      paragraphs: [
        "WhatsApp, Twilio, ElevenLabs, Kling, Google, Meta, and TikTok features depend on those providers and on credentials you supply. Their terms also apply.",
      ],
    },
    {
      heading: "Availability and liability",
      paragraphs: [
        "The service is provided as available. AI replies can be wrong; you remain responsible for bookings and customer communication.",
        "Nothing in these Terms limits liability that cannot be limited under UK law.",
      ],
    },
    {
      heading: "Ending the account",
      paragraphs: [
        "You may delete your account from billing settings, except protected demo accounts. Deletion removes the tenant data described in the Privacy Policy.",
        `${e.companyName} may suspend an account that breaks these Terms.`,
      ],
    },
    {
      heading: "Contact and law",
      paragraphs: [
        `Questions: ${e.contactEmail}. Address: ${e.companyAddress}. Company number: ${e.companyNumber}.`,
        "These Terms are governed by the laws of England and Wales. Courts of England and Wales have exclusive jurisdiction, without affecting mandatory consumer protections.",
      ],
    },
  ],
};

const termsRo: LegalDocument = {
  title: "Termeni și condiții",
  updated: "Ultima actualizare: 2 ianuarie 2027",
  intro: `Acești Termeni reglementează folosirea RedLine, operat de ${e.companyName}. Prin crearea unui cont acceptați acești Termeni și Politica de confidențialitate.`,
  sections: [
    {
      heading: "Serviciul",
      paragraphs: [
        "RedLine este un birou multi-tenant pentru o afacere: chat AI, widget pe site, programări și, opțional, WhatsApp, SMS, Phone AI, conexiuni de marketing și AI Studio.",
        "Se aplică planurile și prețurile de pe pagina principală. Încasarea prin Stripe Checkout nu este activă în această versiune.",
      ],
    },
    {
      heading: "Conturi",
      paragraphs: [
        "Trebuie să furnizați date corecte de cont și să păstrați parola confidențială.",
        "La înregistrare trebuie să acceptați acești Termeni și Politica de confidențialitate. Păstrăm momentul acestei acceptări.",
        "Sunteți responsabil pentru activitatea din cont.",
      ],
    },
    {
      heading: "Datele clienților afacerii",
      paragraphs: [
        "Dacă folosiți RedLine pentru datele personale ale clienților, dumneavoastră sunteți operatorul acelor date, iar RedLine este persoana împuternicită. Se aplică Acordul de prelucrare a datelor.",
        "Trebuie să aveți un temei legal pentru a colecta nume, telefoane, programări și mesaje și pentru a trimite notificări WhatsApp sau SMS.",
      ],
    },
    {
      heading: "Utilizare acceptabilă",
      paragraphs: [
        "Nu folosiți abuziv serviciul, nu încercați să accesați datele altui tenant, nu trimiteți mesaje ilegale și nu folosiți funcțiile AI pentru a face rău.",
        "Conturile demo publicate pe pagina de autentificare nu trebuie șterse.",
      ],
    },
    {
      heading: "Canale terțe",
      paragraphs: [
        "Funcțiile WhatsApp, Twilio, ElevenLabs, Kling, Google, Meta și TikTok depind de acei furnizori și de datele de acces pe care le furnizați. Se aplică și termenii lor.",
      ],
    },
    {
      heading: "Disponibilitate și răspundere",
      paragraphs: [
        "Serviciul este furnizat în limita disponibilității. Răspunsurile AI pot fi greșite; rămâneți responsabil pentru programări și comunicarea cu clienții.",
        "Nimic din acești Termeni nu limitează răspunderea care nu poate fi limitată potrivit legii din UK.",
      ],
    },
    {
      heading: "Închiderea contului",
      paragraphs: [
        "Puteți șterge contul din setările de facturare, cu excepția conturilor demo protejate. Ștergerea elimină datele tenantului descrise în Politica de confidențialitate.",
        `${e.companyName} poate suspenda un cont care încalcă acești Termeni.`,
      ],
    },
    {
      heading: "Contact și lege",
      paragraphs: [
        `Întrebări: ${e.contactEmail}. Adresă: ${e.companyAddress}. Număr de înregistrare: ${e.companyNumber}.`,
        "Acești Termeni sunt guvernați de legea Angliei și Țării Galilor. Instanțele din Anglia și Țara Galilor au competență exclusivă, fără a afecta protecțiile obligatorii ale consumatorilor.",
      ],
    },
  ],
};

const cookiesEn: LegalDocument = {
  title: "Cookie Policy",
  updated: "Last updated: 2 January 2027",
  intro:
    "This Cookie Policy explains the cookies and similar storage RedLine uses. Optional analytics stay blocked until you accept them.",
  sections: [
    {
      heading: "What we use today",
      paragraphs: [
        "The current product sets only essential cookies. It does not load Google Analytics, Vercel Analytics, advertising pixels, or other third-party tracking scripts.",
        "The website chat stores a visitor key in localStorage so the same browser can continue a conversation. That storage is not a cookie.",
      ],
    },
    {
      heading: "Your choice",
      paragraphs: [
        "On first visit a banner asks you to accept all cookies or to keep essential cookies only. The choice is stored in the redline_cookie_consent cookie for one year.",
        "If you choose essential only, non-essential cookies and analytics stay off. You can change the choice later with Cookie settings in the footer.",
      ],
    },
    {
      heading: "How to control cookies in the browser",
      paragraphs: [
        "You can also delete cookies in your browser settings. Blocking essential cookies will stop sign-in and language memory.",
        `Questions: ${e.contactEmail}.`,
      ],
    },
  ],
};

const cookiesRo: LegalDocument = {
  title: "Politica de cookie-uri",
  updated: "Ultima actualizare: 2 ianuarie 2027",
  intro:
    "Această Politică de cookie-uri explică cookie-urile și stocarea similară folosite de RedLine. Analiza opțională rămâne blocată până o acceptați.",
  sections: [
    {
      heading: "Ce folosim astăzi",
      paragraphs: [
        "Produsul actual setează doar cookie-uri esențiale. Nu încarcă Google Analytics, Vercel Analytics, pixeli publicitari sau alte scripturi terțe de urmărire.",
        "Chatul de pe site păstrează o cheie de vizitator în localStorage ca același browser să continue conversația. Această stocare nu este cookie.",
      ],
    },
    {
      heading: "Alegerea dumneavoastră",
      paragraphs: [
        "La prima vizită, un banner vă cere să acceptați toate cookie-urile sau să păstrați doar cookie-urile esențiale. Alegerea se salvează în cookie-ul redline_cookie_consent timp de un an.",
        "Dacă alegeți doar esențiale, cookie-urile neesențiale și analiza rămân oprite. Puteți schimba alegerea ulterior din Setări cookie-uri din subsol.",
      ],
    },
    {
      heading: "Controlul cookie-urilor în browser",
      paragraphs: [
        "Puteți șterge cookie-urile și din setările browserului. Blocarea cookie-urilor esențiale oprește autentificarea și memorarea limbii.",
        `Întrebări: ${e.contactEmail}.`,
      ],
    },
  ],
};

const dpaEn: LegalDocument = {
  title: "Data Processing Agreement",
  updated: "Last updated: 2 January 2027",
  intro: `This Data Processing Agreement ("DPA") forms part of the Terms between the business customer ("Controller") and ${e.companyName} ("Processor", "RedLine").`,
  sections: [
    {
      heading: "Roles",
      paragraphs: [
        "The business is the controller of personal data about its clients, patients, and other end users.",
        "RedLine is the processor. We process that data only to provide the service and on the controller's documented instructions, including the settings the business saves in the dashboard.",
      ],
    },
    {
      heading: "Subject matter and data",
      paragraphs: [
        "Processing covers hosting, AI replies, bookings, CRM records, website chat, WhatsApp, SMS, Phone AI, notifications, and related logs.",
        "Categories of data subjects: the business's clients and people who contact the business. Categories of data: names, phones, emails, appointment details, message content, call or chat transcripts, and technical identifiers.",
      ],
    },
    {
      heading: "Processor duties",
      paragraphs: [
        "We keep personal data confidential, use it only for the service, and ensure people who process it are bound by confidentiality.",
        "We apply appropriate technical and organisational measures, including tenant isolation, hashed passwords, encrypted channel secrets, and HTTPS on the hosted service.",
        "We help the controller respond to data-subject requests and with security incidents, taking into account the nature of processing.",
        "We notify the controller without undue delay after becoming aware of a personal-data breach affecting controller data.",
      ],
    },
    {
      heading: "Sub-processors",
      paragraphs: [
        "The controller authorises the sub-processors listed on this page. We will update the list when the product starts using a new sub-processor that handles personal data.",
        "We remain responsible for sub-processor processing as required by UK GDPR Article 28.",
      ],
    },
    {
      heading: "Retention and deletion",
      paragraphs: [
        "We keep controller data while the account is active. On account deletion we delete the tenant and cascading business records.",
        "A planned three-month appointment retention period is not live in the current product. Until it ships, appointment rows stay until the business deletes them or the account is deleted.",
      ],
    },
    {
      heading: "International transfers",
      paragraphs: [
        "Where a sub-processor processes data outside the UK, the transfer uses a lawful UK GDPR transfer tool.",
      ],
    },
    {
      heading: "Audits and return",
      paragraphs: [
        `The controller may request information reasonably needed to show compliance with this DPA, by writing to ${e.contactEmail}.`,
        "After deletion, residual copies in backups, if any, are overwritten in the ordinary backup cycle of the hosting providers.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [
        `${e.companyName}, ${e.companyAddress}, company number ${e.companyNumber}, ${e.contactEmail}.`,
      ],
    },
  ],
};

const dpaRo: LegalDocument = {
  title: "Acord de prelucrare a datelor",
  updated: "Ultima actualizare: 2 ianuarie 2027",
  intro: `Acest Acord de prelucrare a datelor („DPA”) face parte din Termenii dintre clientul de afaceri („Operator”) și ${e.companyName} („Persoana împuternicită”, „RedLine”).`,
  sections: [
    {
      heading: "Roluri",
      paragraphs: [
        "Afacerea este operatorul datelor personale despre clienții, pacienții și alți utilizatori finali.",
        "RedLine este persoana împuternicită. Prelucrăm acele date numai pentru a furniza serviciul și pe baza instrucțiunilor documentate ale operatorului, inclusiv setările salvate în dashboard.",
      ],
    },
    {
      heading: "Obiectul și datele",
      paragraphs: [
        "Prelucrarea acoperă găzduirea, răspunsurile AI, programările, fișele CRM, chatul de pe site, WhatsApp, SMS, Phone AI, notificările și jurnalele aferente.",
        "Categorii de persoane vizate: clienții afacerii și persoanele care contactează afacerea. Categorii de date: nume, telefoane, emailuri, detalii de programare, conținutul mesajelor, transcrieri de apel sau chat și identificatori tehnici.",
      ],
    },
    {
      heading: "Obligațiile persoanei împuternicite",
      paragraphs: [
        "Păstrăm confidențialitatea datelor, le folosim numai pentru serviciu și ne asigurăm că persoanele care le prelucrează sunt ținute de confidențialitate.",
        "Aplicăm măsuri tehnice și organizatorice adecvate, inclusiv izolarea tenantilor, parole hash-uite, secrete de canal criptate și HTTPS pe serviciul găzduit.",
        "Ajutăm operatorul să răspundă cererilor persoanelor vizate și incidentelor de securitate, ținând seama de natura prelucrării.",
        "Anunțăm operatorul fără întârziere nejustificată după ce aflăm de o încălcare a securității datelor care afectează datele operatorului.",
      ],
    },
    {
      heading: "Subîmputerniciți",
      paragraphs: [
        "Operatorul autorizează subîmputerniciții listați pe această pagină. Vom actualiza lista când produsul începe să folosească un subîmputernicit nou care prelucrează date personale.",
        "Rămânem responsabili pentru prelucrarea subîmputerniciților, potrivit UK GDPR art. 28.",
      ],
    },
    {
      heading: "Retenție și ștergere",
      paragraphs: [
        "Păstrăm datele operatorului cât timp contul este activ. La ștergerea contului ștergem tenantul și înregistrările afacerii care se șterg în cascadă.",
        "O perioadă planificată de retenție de trei luni pentru programări nu este activă în produsul actual. Până la lansare, rândurile de programări rămân până când afacerea le șterge sau contul este șters.",
      ],
    },
    {
      heading: "Transferuri internaționale",
      paragraphs: [
        "Când un subîmputernicit prelucrează date în afara UK, transferul folosește un instrument legal UK GDPR.",
      ],
    },
    {
      heading: "Audit și returnare",
      paragraphs: [
        `Operatorul poate cere informațiile rezonabil necesare pentru a demonstra conformitatea cu acest DPA, scriind la ${e.contactEmail}.`,
        "După ștergere, copiile rămase în backup, dacă există, sunt suprascrise în ciclul obișnuit de backup al furnizorilor de găzduire.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [
        `${e.companyName}, ${e.companyAddress}, număr de înregistrare ${e.companyNumber}, ${e.contactEmail}.`,
      ],
    },
  ],
};

export function legalUi(locale: Locale): LegalUiCopy {
  return locale === "en" ? uiEn : uiRo;
}

export function privacyPolicy(locale: Locale): LegalDocument {
  return locale === "en" ? privacyEn : privacyRo;
}

export function termsOfService(locale: Locale): LegalDocument {
  return locale === "en" ? termsEn : termsRo;
}

export function cookiePolicy(locale: Locale): LegalDocument {
  return locale === "en" ? cookiesEn : cookiesRo;
}

export function dataProcessingAgreement(locale: Locale): LegalDocument {
  return locale === "en" ? dpaEn : dpaRo;
}
