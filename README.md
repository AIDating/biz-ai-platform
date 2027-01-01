# REDLINE

REDLINE is a multi-tenant desk for a small business. The owner signs up, sets how the agent should speak, and pastes a chat widget on their site. Visitors can ask questions, leave a name and phone, and book an open slot. The owner sees the lead, the conversation, and the appointment.

The interface is Romanian by default. English is in `src/i18n/en.ts` and can be switched with RO / EN.

## Run

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

Demo accounts after seeding:

| Business | Email | Password |
| --- | --- | --- |
| Salon Iris | iris@salon-iris.ro | DemoIris2026! |
| Service Auto Radu | radu@service-radu.ro | DemoRadu2026! |
| Clinica Dentară Exemplu (Premium) | clinica@dentară-exemplu.ro | DemoClinica2026! |

The salon test page is [http://127.0.0.1:43123/preview/pk_demo_saloniris](http://127.0.0.1:43123/preview/pk_demo_saloniris).
The dental clinic preview is [http://127.0.0.1:43123/preview/pk_demo_clinicadentara](http://127.0.0.1:43123/preview/pk_demo_clinicadentara).

## LLM key

Copy `.env.example` to `.env`.

```
OPENAI_API_KEY=
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

If `OPENAI_API_KEY` is empty, the widget uses a clearly labelled demo responder. It still reads the business settings, offers real free slots, and can book them. With a key, the same tools go to the model named in `OPENAI_MODEL`.

`SESSION_SECRET` signs the session cookie. Use a long random value outside this machine.

## Publish (Vercel)

Use the **Publish** control in Cursor, or connect the repo in the Vercel dashboard.

Before the live site can sign people in and store bookings:

1. Create a **Postgres** database (Vercel Storage → Postgres, or Neon / Supabase).
2. In `prisma/schema.prisma`, set `provider = "postgresql"` (local stays on SQLite until you do this).
3. In the Vercel project env vars, set at least:
   - `DATABASE_URL` — the Postgres connection string
   - `SESSION_SECRET` — a long random string
   - `CRON_SECRET` — a long random string. Required so the daily appointment purge accepts Vercel Cron.
   - optional: `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`
   - optional: `BNR_RATES_URL` — daily BNR XML for Romanian homepage prices. Unset uses `https://curs.bnr.ro/nbrfxrates.xml`, then `https://www.bnr.ro/nbrfxrates.xml`. A comma-separated list is tried in that order, ahead of those defaults. Display only; charges stay in GBP. If every URL fails, prices stay in pounds.
4. After the first deploy, run migrations against that database (`npx prisma db push` with the production `DATABASE_URL`, then seed if you want the demo salons).

SQLite (`file:./dev.db`) is for local runs only. Vercel’s filesystem is not a durable database.

Session cookies use `Secure` automatically when `VERCEL=1` (HTTPS). Local `npm run start` over plain HTTP keeps them non-Secure so login still works on `127.0.0.1`.

## Appointment retention

Appointments stay for three calendar months after `endsAt`, then the daily job removes them. Vercel Cron calls `GET /api/cron/appointment-retention` every day at 04:00 UTC (`0 4 * * *` in `vercel.json`), separate from the reminders cron at 06:00 UTC. Hobby allows each cron once per day. The cutoff is that same UTC time minus three calendar months. An end earlier than the cutoff is deleted. An end equal to the cutoff stays until a later run moves the cutoff past it. Deletion runs in batches and removes `Appointment` rows only. Client, visitor, worker, and conversation rows stay. Notification log rows stay, with `appointmentId` cleared.

Set `CRON_SECRET` on the Vercel project for Production. Vercel sends `Authorization: Bearer <CRON_SECRET>` with the cron request. The handler accepts that exact value. A missing or different value gets 401, and the purge does not run.

## Embed the widget

In the dashboard, open Widget and copy the snippet. It looks like this:

```html
<script src="http://127.0.0.1:43123/widget.js" data-key="pk_demo_saloniris" async></script>
```

`data-lang="en"` switches the widget chrome to English. The default is Romanian.

When the agent is paused, the chat says the business will reply later and stores the message.

## Team and slot length

Under **Services** the owner manages the team that takes bookings:

- **Workers** — name, role (doctor, barber, waiter, table, room, other, or a custom label) and a weekly schedule. A weekday without a tick is a day off, so nobody is booked then.
- **Slot length** — every business picks a length from 30 minutes to 24 hours, in 30-minute steps. Services keep their own duration, entered in minutes, hours, or days (stored as minutes, up to 7 days).
- **Appointments** — each booking carries a worker dropdown. A worker can hold only one booking at a time, and an empty value leaves the slot business-wide.

Deleting a worker keeps the appointments: they fall back to Unassigned.

## WhatsApp and Phone AI

Both channels are real adapters now, with the tenant's own credentials stored encrypted in the `Integration` row.

**WhatsApp (Cloud API)** — Dashboard → WhatsApp → Settings:

1. Fill in the WABA id, phone number id, system user token, app secret and a verify token you invent.
2. Copy the webhook URL shown on the page into Meta → WhatsApp → Configuration → Webhook, and subscribe to `messages`.
3. Switch the channel on. Inbound text goes through the same agent as the widget; the reply is sent with the tenant token.

Meta retries a slow webhook, so every message id is recorded in `ChannelEvent` and a retry never books twice. A wrong `X-Hub-Signature-256` is rejected with 401.

**Phone AI (Twilio-compatible)** — Dashboard → Phone AI → Voice:

1. Fill in the account SID, the caller-facing number and the auth token.
2. In Twilio, point Voice → A call comes in (HTTP POST) at the webhook URL. Signature validation uses the account auth token.
3. The adapter answers in TwiML: it speaks the agent reply, then listens for the next sentence, and records one `call` event per turn.

Both channels need RedLine Premium Services. Set `NEXT_PUBLIC_SITE_URL` in production so the page shows the public webhook address instead of the deployment host.

## Tests

```bash
npm test
```

The suite checks that one business cannot read or change another's rows, and that two bookings cannot take the same time.

## What comes later

The data model already has a place for it, and phase 1 does not turn it on:

- WhatsApp, phone, and TikTok use the same `handleInbound` path, with a channel on the visitor and the conversation.
- A marketing agent can store a `ContentProposal`. Nothing here publishes a post or spends money. A person would have to approve that first.

---

# REDLINE

REDLINE este recepția unei afaceri mici. Proprietarul își face cont, spune agentului cum să vorbească și pune un chat pe site. Vizitatorul întreabă, lasă numele și telefonul și poate rezerva un interval liber. Proprietarul vede clientul, conversația și programarea.

Interfața este în română. Engleza este în `src/i18n/en.ts` și se schimbă din RO / EN.

## Pornire

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

Deschideți [http://127.0.0.1:43123](http://127.0.0.1:43123).

Conturi demo, după seed:

| Afacere | Email | Parolă |
| --- | --- | --- |
| Salon Iris | iris@salon-iris.ro | DemoIris2026! |
| Service Auto Radu | radu@service-radu.ro | DemoRadu2026! |
| Clinica Dentară Exemplu (Premium) | clinica@dentară-exemplu.ro | DemoClinica2026! |

Pagina de test a salonului: [http://127.0.0.1:43123/preview/pk_demo_saloniris](http://127.0.0.1:43123/preview/pk_demo_saloniris).
Previzualizare clinică: [http://127.0.0.1:43123/preview/pk_demo_clinicadentara](http://127.0.0.1:43123/preview/pk_demo_clinicadentara).

## Cheia de model

Copiați `.env.example` în `.env`.

```
OPENAI_API_KEY=
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

Dacă `OPENAI_API_KEY` este goală, chatul folosește un răspuns demonstrativ, marcat ca atare. Citește setările afacerii, oferă intervale reale și poate face programarea. Cu o cheie, aceleași unelte merg la modelul din `OPENAI_MODEL`.

`SESSION_SECRET` semnează sesiunea. În afara acestei mașini, puneți un șir lung și aleator.

## Publicare (Vercel)

Folosiți **Publish** în Cursor sau conectați repo-ul în Vercel.

Înainte ca site-ul live să țină sesiuni și programări:

1. Creați o bază **Postgres** (Vercel Storage → Postgres, sau Neon / Supabase).
2. În `prisma/schema.prisma`, setați `provider = "postgresql"` (local rămâne pe SQLite până atunci).
3. În variabilele de mediu Vercel puneți cel puțin:
   - `DATABASE_URL` — connection string Postgres
   - `SESSION_SECRET` — șir lung aleator
   - `CRON_SECRET` — șir lung aleator. Obligatoriu ca ștergerea zilnică a programărilor să accepte Vercel Cron.
   - opțional: `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`
   - opțional: `BNR_RATES_URL` — XML-ul zilnic BNR pentru prețurile în lei de pe homepage. Nesetat folosește `https://curs.bnr.ro/nbrfxrates.xml`, apoi `https://www.bnr.ro/nbrfxrates.xml`. O listă separată prin virgulă se încearcă în ordine, înaintea acelor adrese. Doar afișare; încasările rămân în GBP. Dacă toate adresele eșuează, prețurile rămân în lire.
4. După primul deploy, rulați migrările pe acea bază (`npx prisma db push` cu `DATABASE_URL` de producție, apoi seed dacă vreți saloanele demo).

SQLite (`file:./dev.db`) e doar pentru local. Pe Vercel filesystem-ul nu e bază de date.

Cookie-urile de sesiune sunt `Secure` automat când `VERCEL=1` (HTTPS). Local, pe HTTP, rămân fără Secure ca să meargă loginul pe `127.0.0.1`.

## Păstrarea programărilor

Programările rămân trei luni calendaristice după `endsAt`, apoi jobul zilnic le șterge. Vercel Cron apelează `GET /api/cron/appointment-retention` în fiecare zi la 04:00 UTC (`0 4 * * *` în `vercel.json`), separat de cronul de remindere de la 06:00 UTC. Pe Hobby, fiecare cron poate rula o dată pe zi. Limita este acel moment UTC minus trei luni calendaristice. O programare cu sfârșitul înainte de limită este ștearsă. Una cu sfârșitul exact pe limită rămâne până când o rulare ulterioară mută limita. Ștergerea se face în loturi și elimină doar rândurile `Appointment`. Rândurile de client, vizitator, lucrător și conversație rămân. Jurnalul de notificări rămâne, cu `appointmentId` golit.

Setați `CRON_SECRET` în proiectul Vercel, pentru Production. Vercel trimite `Authorization: Bearer <CRON_SECRET>` cu cererea cron. Handlerul acceptă exact acea valoare. Dacă lipsește sau diferă, răspunsul este 401 și ștergerea nu pornește.

## Widgetul

În panou, la Widget, copiați scriptul:

```html
<script src="http://127.0.0.1:43123/widget.js" data-key="pk_demo_saloniris" async></script>
```

`data-lang="en"` trece cadrul chatului în engleză. Implicit este româna.

Când agentul este oprit, chatul spune că afacerea răspunde mai târziu și păstrează mesajul.

## Echipă și durata intervalului

În **Servicii** proprietarul își administrează echipa care preia programările:

- **Lucrători** — nume, rol (doctor, frizer, ospătar, masă, altul) și program săptămânal. O zi fără bifă este zi de odihnă, deci nimeni nu primește programări atunci.
- **Durata intervalului** — fiecare afacere alege 30, 60, 120 sau 180 de minute. Ziua este împărțită în intervale de această durată; serviciile își păstrează durata lor în minute.
- **Programări** — fiecare programare are un dropdown cu lucrătorul. Un lucrător poate avea o singură programare la un moment dat, iar valoarea goală lasă intervalul la nivelul afacerii.

Ștergerea unui lucrător păstrează programările: ele trec pe „Nealocat”.

## WhatsApp și Phone AI

Ambele canale sunt adaptoare reale, cu credențialele afacerii criptate în rândul `Integration`.

**WhatsApp (Cloud API)** — Dashboard → WhatsApp → Setări:

1. Completați WABA id, phone number id, tokenul de system user, app secret și un verify token ales de dumneavoastră.
2. Copiați URL-ul de webhook din pagină în Meta → WhatsApp → Configuration → Webhook și abonați-vă la `messages`.
3. Porniți canalul. Mesajele primite intră în același agent ca widgetul; răspunsul pleacă cu tokenul afacerii.

Meta retrimite webhook-ul dacă răspunsul întârzie, așa că fiecare id de mesaj este înregistrat în `ChannelEvent` și o retrimitere nu rezervă de două ori. O semnătură `X-Hub-Signature-256` greșită primește 401.

**Phone AI (compatibil Twilio)** — Dashboard → Phone AI → Voice:

1. Completați account SID, numărul apelat și auth tokenul.
2. În Twilio, setați Voice → A call comes in (HTTP POST) la URL-ul de webhook. Semnătura este verificată cu auth tokenul contului.
3. Adaptorul răspunde în TwiML: rostește răspunsul agentului, apoi ascultă propoziția următoare și înregistrează un eveniment `call` pe fiecare tură.

Ambele canale cer RedLine Premium Services. În producție setați `NEXT_PUBLIC_SITE_URL`, ca pagina să afișeze adresa publică a webhook-ului, nu gazda de deploy.

## Teste

```bash
npm test
```

Testele arată că o afacere nu poate citi sau modifica datele alteia și că două programări nu pot ocupa aceeași oră.

## Ce urmează

Modelul de date are deja locul, iar faza asta nu le pornește:

- WhatsApp, telefonul și TikTok intră pe același `handleInbound`, cu un canal pe vizitator și pe conversație.
- Un agent de marketing poate salva un `ContentProposal`. Nimic de aici nu publică și nu cheltuie. Ar trebui ca un om să aprobe înainte.
