# Zadání: Rezervace schůzek (vlastní „Calendly“ pro vizitky)

Zadal: Lukáš, 30. 11. 2026. Stavět bude Lukášův bratr s Claude Code. Stejný soubor leží ve **spx-hub**, **spx-dbc** a **spx-core**, každé repo dělá svou část (bod 10).

**Rozhodnutí Lukáše:**
- funkce je součástí tarifu **Růst** (a vyšších),
- jen schůzky **1:1**,
- **platby předem až později**,
- kalendáře **Google a iCloud**,
- o ověření u Googlu se žádá hned,
- heslo k iCloudu se ukládá šifrovaně,
- na vizitce bude vlastní záložka,
- **rezervace platí až po potvrzení majitelem** (bod 6),
- **SMS připomínky zatím ne**,
- osobní údaje klientů z rezervací se **12 měsíců po schůzce anonymizují**.

## 1. Co to je

Klient majitele vizitky si na vizitce v záložce **Schůzka** vybere typ schůzky, volný termín a vyplní jméno, telefon a e-mail. Volné termíny se počítají z pracovní doby majitele, kterou nastaví v HUBu, a z jeho **Google nebo iCloud kalendáře**, aby se nikdy nenabídl obsazený čas.

Odeslaná rezervace je **žádost**: termín se podrží, do kalendáře majitele se zapíše jako předběžná a majitel ji v HUBu nebo jedním kliknutím z e-mailu **potvrdí, nebo odmítne**. Teprve po potvrzení dostane klient pozvánku do kalendáře. Do CRM nic nejde (bod 12.4).

## 2. Předloha (plátno, `spec/design/rezervace/`)

| Soubor | Co |
|---|---|
| `RezervacePrincipy.png` | Shrnutí pravidel na vizitce |
| `Rezervace1–4.png` | Vizitka: typ → termín → údaje → hotovo |
| `Rezervace5.png` | Pixela nabídne termíny + prázdný stav |
| `HubRezervace.png` | HUB: přehled rezervací, týden ve čtverečcích |
| `HubRezervaceTypy.png` | HUB: typy schůzek a jejich úprava |
| `HubRezervaceDostupnost.png` | HUB: pracovní doba, pravidla, volno |
| `HubRezervaceKalendare.png` | HUB: připojení Google a iCloud |
| `HubRezervaceMobil.png` | HUB na mobilu |

Vizitka přebírá barvu a písmo konkrétní vizitky (v návrhu tyrkys lukas-kaleta.cz). HUB je v novém vzhledu (`zadani-hub-redesign.md`).

## 3. Architektura

```
Vizitka (spx-dbc)                HUB (spx-hub)                         Kalendáře
záložka Schůzka  ──GET/POST──▶  /api/public/booking/*  ──freeBusy──▶  Google Calendar API
Pixela (chat)    ──tool─────▶   (CORS jen doména vizitky)  ──CalDAV──▶  iCloud (caldav.icloud.com)
                                 /rezervace (správa, přihlášení)
                                 cron: připomínky, kontrola připojení
                                        │
                                        ▼
                                 Firestore (sdílený se spx-core)
                                 bookingSettings, bookingTypes,
                                 bookingCalendars, bookings
```

Řídí se dnešními vzory:
- Reference a Přednášky: data v HUBu, vizitka je načte přes `HUB_URL` a prohlížeč volá veřejné API HUBu s CORS jen pro doménu vizitky (`lib/card-cors.ts`).
- Funkci zapíná tým v CRM v `clients.hubFeatures`: přidat `booking`, dostupné jen pro plán `pro` a `summit` (CRM to hlídá při zapnutí, HUB i vizitka při čtení).

**Nic se nesynchronizuje dopředu.** Obsazené časy se čtou z kalendáře v okamžiku, kdy klient otevře termíny (cache 60 s na instanci). Těsně před uložením rezervace se ověří znovu.

## 4. Datový model (Firestore, zápis jen admin SDK, pravidla klientům zakážou čtení)

```ts
// bookingSettings/{instanceId}
{
  enabled: boolean
  timezone: "Europe/Prague"
  weeklyHours: { mon: [{ from: "08:00", to: "12:00" }, …], …, sun: [] }
  rules: { minNoticeHours: 12, horizonDays: 30, slotStepMin: 30 }
  exceptions: [{ from: "2026-12-23", to: "2027-01-01", label: "Vánoce" }]
  writeTo: { calendarId: string, provider: "google" | "icloud" } | null
  notifyEmail: string            // kam chodí upozornění majiteli
  publicSlug: string             // pro odkaz <vizitka>/schuzka
}

// bookingTypes/{id}
{
  instanceId, name, description, durationMin: 15 | 30 | 45 | 60 | number,
  locations: { inPerson?: { address: string }, online?: true, phone?: true },
  bufferAfterMin: number, maxPerDay: number | null, active: boolean, order: number
}

// bookingCalendars/{id}   ← citlivé, jen server
{
  instanceId, provider: "google" | "icloud", accountEmail,
  secret: { iv, tag, data },     // AES-256-GCM: Google refresh token / iCloud heslo pro aplikaci
  calendars: [{ id, name, color, checkBusy: boolean }],
  status: "ok" | "error" | "revoked", lastCheckAt, lastError?
}

// bookings/{id}
{
  instanceId, typeId, start: Timestamp, end: Timestamp,   // UTC
  location: "inPerson" | "online" | "phone", meetUrl?,
  client: { name, phone, email, note? },
  status: "pending" | "confirmed" | "declined" | "expired" | "cancelled",
  cancelledBy?: "client" | "owner", declineReason?: string,
  confirmBy: Timestamp,          // do kdy musí majitel potvrdit (bod 6)
  ownerActionTokenHash: string,  // jednorázové odkazy Potvrdit/Odmítnout v e-mailu majiteli
  anonymizedAt?: Timestamp,      // 12 měsíců po schůzce: jméno, telefon, e-mail, poznámka smazané
  rescheduledFrom?: bookingId,
  source: "card" | "pixela" | "link",
  manageTokenHash: string,       // odkaz pro klienta na změnu/zrušení, v DB jen hash
  external?: { provider, calendarId, eventId },
  reminderSentAt?: Timestamp, createdAt
}

// bookingLocks/{instanceId}_{YYYY-MM-DD}   ← jen pro transakci proti dvojí rezervaci
```

**Šifrování:**
- klíč `BOOKING_ENCRYPTION_KEY` (32 bajtů, base64) jen v env HUBu,
- helper `lib/crypto.ts` (`encrypt`/`decrypt`, AES-256-GCM, náhodné IV),
- tajemství se nikdy neposílá do prohlížeče ani do logů.

## 5. Volné termíny (srdce celé věci)

`lib/booking/slots.ts`, čistá funkce + testy:

1. Pro každý den v rozsahu (od teď + `minNoticeHours` do `horizonDays`) vezmi `weeklyHours` v časové zóně instance. Pozor na přechod na letní/zimní čas: počítej v `Europe/Prague`, ukládej v UTC.
2. Odečti `exceptions`.
3. Nařež začátky po `slotStepMin`. Slot = `[start, start + durationMin]` a musí se celý vejít do pracovního okna.
4. Odečti **obsazené časy**: události z kalendářů s `checkBusy` (jen začátek a konec, žádný obsah) a `bookings` ve stavu `pending` i `confirmed`, obojí rozšířené o `bufferAfterMin`. Žádost čekající na potvrzení drží termín stejně jako potvrzená schůzka.
5. Odečti dny, kde je `maxPerDay` vyčerpané.
6. Výsledek: `{ days: ["2026-12-09", …], slots: { "2026-12-09": ["09:30", …] }, next: "2026-12-01T09:30" }`.

**Zdroje obsazenosti:**
- **Google:** `POST https://www.googleapis.com/calendar/v3/freeBusy` pro vybrané kalendáře (jeden dotaz na celý rozsah).
- **iCloud (CalDAV):** knihovna `tsdav`:
  - přihlášení na `https://caldav.icloud.com` (Apple ID + heslo pro aplikaci),
  - `calendar-query` s `time-range`,
  - opakované události rozbal (`ical.js` nebo `rrule`),
  - celodenní události s „volný“ (`TRANSP:TRANSPARENT`) neblokují.
- **Když kalendář neodpoví** (chyba, vypršel token): **nenabízej žádné termíny**. Vizitka ukáže prázdný stav s tlačítkem Zavolat, majitel dostane upozornění v HUBu a e-mail a `bookingCalendars.status = "error"`. Dvojí rezervace je horší než chvíle bez termínů.

## 6. Vytvoření rezervace (proti dvojímu obsazení)

`POST /api/public/booking/{instanceId}`:

1. Ochrana jako `/api/lead`: skryté pole, minimální čas, rate limit (5 rezervací / hodinu / IP).
2. Validace (zod): typ aktivní, místo patří k typu, telefon a e-mail ve správném tvaru.
3. Znovu spočítej sloty jen pro ten den, **čerstvě z kalendáře (bez cache)**. Když čas už není volný, vrať 409 a vizitka nabídne nejbližší jiné časy.
4. **Firestore transakce** nad `bookingLocks/{instance}_{den}` + kontrola překryvu s `bookings` (pending i confirmed) → zápis `bookings` se stavem **`pending`**.
5. Po transakci (při chybě žádost platí dál, jen se zaloguje a zkusí znovu cronem):
   - **předběžná událost do kalendáře majitele**, aby termín viděl a nic jiného si na něj nedal:
     - Google: `events.insert` se `status: "tentative"` a názvem „Čeká na potvrzení: Petr Kovář, Úvodní konzultace“,
     - iCloud: `PUT` VEVENT se `STATUS:TENTATIVE`,
   - **e-mail klientovi:** „Žádost o schůzku jsme přijali, potvrzení vám přijde do …“ + odkaz na zrušení. **Bez pozvánky do kalendáře.**
   - **e-mail majiteli** s tlačítky **Potvrdit** a **Odmítnout** (jednorázové podepsané odkazy, fungují bez přihlášení, platí do `confirmBy`) + notifikace v HUBu a push.

### Potvrzení majitelem

**Lhůta `confirmBy`:**
- 24 hodin od žádosti, ale nejpozději 2 hodiny před začátkem schůzky. Platí to, co nastane dřív.
- Po 4 hodinách bez reakce přijde majiteli připomínka (e-mail + push).

**Potvrdit** (HUB nebo odkaz z e-mailu):
- před potvrzením znovu ověř kalendář. Když se mezitím objevil konflikt, majitel uvidí varování a může přesto potvrdit, nebo navrhnout jiný čas,
- `status: confirmed`,
- událost v kalendáři přepni na potvrzenou a odstraň „Čeká na potvrzení“ z názvu. U online schůzky vytvoř Meet (`conferenceData.createRequest`),
- **e-mail klientovi:** potvrzení + `.ics` (`METHOD:REQUEST`) + odkaz na změnu/zrušení,
- **do CRM nic** (rozhodnuto 2. 12., bod 12.4): rezervace žijí jen v HUBu, poradce dostane e-mail. Stejně jako dnešní poptávky z vizitky.

**Odmítnout:**
- majitel může napsat krátký důvod (nepovinné),
- `status: declined`, smaž předběžnou událost z kalendáře,
- **e-mail klientovi:** omluva + důvod + odkaz na výběr jiného termínu na vizitce.

**Lhůta vyprší:**
- cron nastaví `status: expired`, uvolní termín a smaže předběžnou událost,
- klientovi pošle stejný e-mail jako při odmítnutí, jen bez důvodu,
- majiteli pošle upozornění „Žádost vypršela“.

**Změna a zrušení:**
- `/api/public/booking/manage/{token}` (GET detail, POST `cancel` / `reschedule`), stránka na vizitce `<vizitka>/schuzka/sprava?t=…`.
- Zrušení smaže událost z kalendáře a pošle e-mail oběma.
- Přeložení = nová rezervace + zrušení staré v jedné transakci.

## 7. Připojení kalendářů

**Google (OAuth 2.0, webová aplikace):**
- **Rozsahy:**
  - `calendar.calendarlist.readonly` (seznam kalendářů),
  - `calendar.freebusy` (obsazenost),
  - `calendar.events` (zápis rezervací a Meet).
- `access_type=offline`, `prompt=consent`, `state` s podpisem proti CSRF. Callback `https://hub.solopixel.cz/api/booking/google/callback`. Refresh token šifrovaně do `bookingCalendars`.
- **Odpojení:** revoke tokenu u Googlu + smazání záznamu.
- **Ověření aplikace u Googlu (udělat hned, trvá týdny):**
  - OAuth consent screen „SoloPixel“ v projektu Google Cloud,
  - ověřená doména solopixel.cz (Search Console),
  - odkazy na zásady ochrany soukromí a podmínky,
  - zdůvodnění každého rozsahu,
  - krátké video, jak HUB kalendář používá.
  
  Do schválení platí limit 100 testovacích uživatelů a varování „neověřená aplikace“. Testovací uživatele přidat ručně (Lukáš a pilotní klienti).

**iCloud (CalDAV):**
- Formulář podle `HubRezervaceKalendare.png`: návod na heslo pro aplikaci (account.apple.com → Přihlášení a zabezpečení → Hesla pro aplikace).
- Po uložení hned zkus přihlášení a načti seznam kalendářů. Chyba = srozumitelná hláška („Heslo neplatí, vytvořte nové“).
- Heslo šifrovaně. Nikdy se nevrací do prohlížeče (formulář ukazuje jen „uloženo“).

**Kontrola připojení:** cron každou hodinu zkusí u každého kalendáře lehký dotaz. Při chybě `status: "error"` + upozornění majiteli („Kalendář se odpojil, rezervace jsou pozastavené“).

## 8. Vizitka (spx-dbc)

- **Záložka „Schůzka“** (`type: "custom", component: "BookingSection"`, cesta `/schuzka`) se přidá automaticky jako `REFERENCES_TAB`, když `hubFeatures.booking` a `bookingSettings.enabled` (načteno z HUBu přes `HUB_URL`, revalidace 5 min). Pořadí: za Reference, před „Chci vizitku“.
- **Tlačítko „Schůzka“ v hlavičce** vedle Zavolat, jen když je záložka zapnutá.
- **Kroky podle `Rezervace1–4`:**
  - jeden typ = krok 1 se přeskočí,
  - kalendář a časy se načítají z veřejného API (`/slots`) při otevření záložky,
  - URL drží stav (`/schuzka?typ=…&den=…&cas=…`), takže funguje odkaz od Pixely i tlačítko Zpět.
- **Pixela:**
  - nový nástroj `najdi_terminy(typ?, od?)` vrátí 3 nejbližší sloty,
  - Pixela je ukáže jako tlačítka, která otevřou záložku s předvyplněným časem,
  - **Pixela sama nerezervuje**, údaje vyplňuje klient (souhlas, správnost).
- **GA4 (jen se souhlasem):** `booking_open`, `booking_slot_select`, `booking_complete` (s `type`, bez osobních údajů). V HUBu ve statistikách nová akce „Domluvili schůzku“.
- Na stránce Ochrana osobních údajů vizitky doplnit odstavec o rezervacích.

## 9. HUB (spx-hub)

- Menu „Rezervace“ ve skupině Vizitka (jen s `hubFeatures.booking`), čtyři záložky podle předlohy: Přehled, Typy schůzek, Dostupnost, Kalendáře.
- **Žádosti čekající na potvrzení** jsou v Přehledu úplně nahoře, s tlačítky **Potvrdit** / **Odmítnout** a lhůtou („potvrďte do zítra 9:14“). V menu u Rezervací odznak s jejich počtem.
- **Majitel v Přehledu u potvrzených schůzek může:**
  - zavolat,
  - zrušit (klient dostane e-mail),
  - přeložit (pošle klientovi nabídku nového času e-mailem s odkazem),
  - označit „nedorazil“.
- **První spuštění** = průvodce ve 3 krocích:
  1. připojit kalendář,
  2. první typ schůzky (předvyplněná „Úvodní konzultace 30 min“),
  3. pracovní doba (předvyplněná Po–Pá 8–17).

  Po dokončení se na vizitce rovnou objeví záložka.
- Odkaz na rezervace a QR (stejný vzor jako u Referencí).

## 10. Rozdělení práce a pořadí

| Fáze | Repo | Co | Hotovo, když |
|---|---|---|---|
| 0 | Google Cloud | Žádost o ověření OAuth aplikace, testovací uživatelé | žádost odeslaná |
| 1 | spx-core | `hubFeatures.booking` (jen `pro`/`summit`) | jde zapnout u klienta |
| 2 | spx-hub | Datový model, `lib/crypto.ts`, `lib/booking/slots.ts` + testy, HUB: Typy a Dostupnost | sloty počítá test i pro přechod času |
| 3 | spx-hub | Google připojení, freeBusy, zápis události + Meet | rezervace z testovacího skriptu skončí v Google kalendáři |
| 4 | spx-hub + spx-dbc | Veřejné API, záložka Schůzka, e-maily s .ics, změna/zrušení | celý průchod na lukas-kaleta.cz (náhled) |
| 5 | spx-hub | iCloud přes CalDAV | totéž s iCloud kalendářem |
| 6 | spx-hub + spx-dbc | Přehled v HUBu, připomínka den předem (cron), kontrola připojení, Pixela, GA4 | pilot u Lukáše 2 týdny |

Fáze 4 obsahuje i celé potvrzování (žádost → potvrdit/odmítnout/vypršení), bez něj se rezervace nezapíná.

Ve `vercel.json` HUBu přidat crony (chránit `CRON_SECRET`):
- `/api/cron/booking-reminders` každých 15 minut: připomínka majiteli u nepotvrzených žádostí, vypršení žádostí, připomínka klientovi den předem,
- `/api/cron/booking-calendars` každou hodinu: kontrola připojení,
- `/api/cron/booking-retention` jednou denně: anonymizace rezervací 12 měsíců po schůzce.

**Nové env (HUB):** `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `BOOKING_ENCRYPTION_KEY`, `CRON_SECRET` (pokud už není). Nikdy do `.env.example` se skutečnými hodnotami.

## 11. Testy, bez kterých se nenasazuje

- [ ] Sloty: pracovní doba, výjimky, pauza po schůzce, denní limit, předstih, horizont, **přechod na letní a zimní čas** (29. 3. a 25. 10. 2026/2027).
- [ ] Dva klienti klikají na stejný čas zároveň → jeden uspěje, druhý dostane 409 a jiné časy.
- [ ] Událost v Google i iCloud kalendáři (i opakovaná) zablokuje slot. Celodenní „volno“ neblokuje.
- [ ] Kalendář vrací chybu → vizitka nenabízí termíny, majitel dostane upozornění.
- [ ] Zrušení a přeložení odkazem z e-mailu, odkaz po zrušení už nic nedovolí.
- [ ] `.ics` z e-mailu jde přidat do Google, Apple i Outlook kalendáře.
- [ ] Tajemství kalendářů nejsou v odpovědích API, v logu ani v prohlížeči.
- [ ] Klient bez tarifu Růst záložku ani menu nevidí.
- [ ] Žádost drží termín, potvrzení i odmítnutí z e-mailu funguje bez přihlášení a jen jednou. Vypršení uvolní termín a pošle e-mail.
- [ ] Anonymizace: rezervace starší 12 měsíců po schůzce nemá jméno, telefon, e-mail ani poznámku. Statistiky (počty) zůstávají.

## 12. Rozhodnuto (Lukáš, 30. 11.)

1. Rezervace **platí až po potvrzení** majitelem (bod 6).
2. **SMS připomínky zatím ne**, jen e-mail.
3. Osobní údaje z rezervací se **12 měsíců po schůzce anonymizují**. Doplnit na stránky Ochrana osobních údajů (vizitky i HUB).
4. **Rezervace do CRM nechodí** (Lukáš, 2. 12.): žádná poptávka v `leads` ani jinde, `leads` jsou v CRM zrušené a poptávky z vizitky dnes chodí jen e-mailem poradci. Bez `bookings.leadId`.
