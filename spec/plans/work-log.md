# Work Log

Nejnovější záznamy nahoře.

## 2026-12-17: Tým kanceláře, část A (v2.2.0, větev feat/tym-kancelare)

- Zadání `spec/assign/zadani-tym-kancelare.md`, část A (Core). Záložka **Tým kanceláře** v detailu klienta (admin, member): ředitel kanceláře, členové s vizitkou (`clients.teamLeadId`) i bez ní (`clients.team.manual`), pořadí přetažením nebo šipkami, zrušení týmu. V seznamu klientů štítek „Ředitel“ a „Tým: X“.
- API `/api/clients/[id]/team` (GET, PUT, DELETE), `/team/photo` (600×600 webp do Storage `teams/`), `/team/candidates` (výběr poradců, navíc proti zadání). Pravidla hlídá `lib/office-team.ts`, zápis v jedné transakci `lib/office-team-store.ts`. Po změně se volá `POST https://{web ředitele}/api/revalidate/team` (`after`, 4 s, chyba se jen zaloguje).
- Navíc: ředitele s členy nejde trvale smazat z archivu; fotka odebraného ručního člena se ze Storage maže; `sharp` je přímá závislost (dřív jen přes Next).
- **Fotka na web** (Lukáš 17. 12., nad rámec zadání): řediteli i členům s vizitkou jde nahrát vlastní fotka jen na web (`clients.team.photos`, Storage `teams/{ředitel}/web/`), vizitka se nemění. HUB ji posílá jako `photoUrl` u členů `card` i u `lead`.
- `npm test` (node:test přes tsx) pro pravidla týmu, první testy v repu. Firestore rules ani indexy se nemění.
- Ověřeno: tsc, eslint, build v kopii repa, 10 testů, API proti napodobenině Firestore v paměti, záložka v prohlížeči s umělými daty (i 390 px). Proti skutečné databázi a Storage neověřeno.

## 2026-12-07: Měkčí světlý režim (v2.2.0)

- Světlý režim bez černých tlačítek (varianta A1 „Světlejší teal“, po návrzích A/B/C a zesvětlení A): `--primary` `#7DD8CB` s textem `#0B3B37` (7,4:1), hover `--primary-hover` `#6FD3C4`, zaškrtávátko zůstává sytá teal (`--check`), text břidlicový `#1F2937`, popisky `#5B6472`, aktivní menu světlá mint pilulka (`--sidebar-primary`), navy pilulka stavu je světlá teal.
- Nové tokeny místo natvrdo `bg-navy`: `--emph` / `--emph-foreground` / `--emph-mark` (odznaky, dnešek, avatar, události) a `--float` / `--float-border` (toast, lišta hromadných akcí, souhrn faktury). V tmavém režimu mají původní hodnoty, tmavý režim se nemění.
- Odkazy a ikony s `text-primary` jsou `text-teal` (světlá teal jako text by neměla kontrast; v tmavém je teal = primary, beze změny).
- Zůstává navy: blok kódu v chatu tiketu a ztmavení pod okny.
- Ověřeno: lint (0 chyb), build, přihlašovací stránka lokálně; backlog, detail tiketu a nová faktura (A1 znovu backlog) náhledem tokenů vložených do produkce v prohlížeči (lokálně se bez hesla nešlo přihlásit, emulátor tu nejede).

## 2026-12-07: Náskok jako zrušený tarif (v2.2.0, větev feature/odebrat-naskok)

- Ticket ZMĚNA CENÍKU: web a vizitky Náskok ruší (spx-web #175, spx-dbc #307). V datech ho mají 2 aktivní předplatná (Lada Kaletová, Karel Kaleta, 749 Kč/měs), proto Karel zvolil: tarif v kódu zůstává jako skrytý legacy, data se nemění.
- `lib/plans.ts`: `summit` má `legacy: true`, nový `ACTIVE_PLAN_KEYS` (bez zrušených). `PLAN_KEYS` dál validuje uložená data (zod), `planLabel` dál ukazuje „Náskok“ (i u starých poptávek z webu).
- Formulář předplatného nabízí jen Start a Růst; Náskok jen u předplatného, které ho už má („Náskok (zrušený tarif)“). Ceník ve faktuře („Z ceníku“) jen Start a Růst. Fakturace (cron, faktury) beze změny.
- Rezervace (`HUB_FEATURE_PLANS.booking`) dál pouští `summit`, text v UI ukazuje jen „Růst“.
## 2026-12-03: Rezervace, fáze 1 v CRM (v2.1.0, větev feat/rezervace)

- Základ je Karlův commit fáze 1 (2. 12.), rebasnutý na `devel` s novým vzhledem 2.0.0: funkce HUBu **Rezervace** (`clients.hubFeatures.booking`) ve skupině Schůzky, jen tarif Růst a Náskok (`HUB_FEATURE_PLANS`), hlídá `PATCH /api/clients/[id]/hub-features` (409). `firestore.rules`: zákaz `bookingSettings`, `bookingTypes`, `bookingCalendars`, `bookings`, `bookingLocks` pro klientský SDK, nasadit `firebase deploy --only firestore`.
- Doplněno: karta HUB přepínač u jiného tarifu zašedí (tarify z předplatných vizitky; obchodník je nevidí, u něj hlídá jen server), `data-model.md` s `hubFeatures.booking` a odkazem na kolekce v hubu.
- Rezervace do CRM nechodí (Lukáš, 2. 12.): v zadání bod 12.4, zdroj poptávky `rezervace` v leads odpadá.

## 2026-12-03: Pojistka mapy vizitek (v2.0.1)

- 3. 12. po nasazení 2.0.0 nešla otevřít žádná vizitka: mapa `cards` v Global Config byla přepsaná skoro prázdná (proxy spx-dbc vracela „Vizitka nenalezena“). Kód mapy se nezměnil; nejspíš ji přepsalo CRM připojené k jiné databázi (lokální `.env.local` nebo preview s `VERCEL_*`). Opraveno tlačítkem Synchronizovat všechny vizitky.
- `writeCardsMap()` v `lib/card-deploy.ts`: před zápisem přečte současnou mapu (`getGlobalConfigItem` v `lib/vercel.ts`) a když by zmizely víc než 2 vizitky najednou, nezapíše nic (`CardsMapShrinkError`). Platí pro uložení, vytvoření i smazání vizitky a archivaci klienta. `POST /api/instances/sync` vrací 409 `cards-shrink`, tlačítko nabídne „Přesto přepsat“ (`force`). Když současnou mapu nejde přečíst, zapíše se s varováním. Synchronizace teď nejdřív zapíše mapu, až pak dorovná domény.
- Ověřeno: tsc, eslint. Proti Vercelu neověřeno (token jen na produkci).

## 2026-12-01: Moje fakturace pod vlastním IČO (v1.58.0)

- Nová sekce **Moje fakturace** (`/my-invoices`, Finance) pro faktury pod vlastním IČO, mimo fakturaci SoloPixelu (ta dál bere `settings/company`). Vidí ji jen účet s `users/{uid}.ownInvoicing: true` (přepínač v Nastavení → Uživatelé, jen pro admin/member); menu a hledání řeší `NavFeature` v `lib/nav.ts`.
- Moje údaje (dodavatel, účet, patička se zápisem v rejstříku, splatnost, pořadí příští faktury), odběratel z adresáře nebo z ARES podle IČO, položky jako u faktur SoloPixelu. Koncept bez čísla, číslo `RRRR-NNNN` a VS až při vystavení. Stavy vystaveno, zaplaceno (i zpět), storno; smazat jde jen koncept. Číslo vystavené faktury jde v detailu ručně změnit (tužka u čísla): musí být unikátní, VS se přepočítá z číslic, letošní číslo za řadou posune čítač a ručně obsazená čísla řada přeskočí.
- Stažení PDF (bez loga SoloPixel) a ISDOC 6.0.2 pro účetní programy, export za období jako ZIP (ISDOC, PDF, `prehled.csv`). Vlastní ZIP bez komprese (`lib/zip.ts`), bez nové závislosti.
- Data v `ownInvoicing/{uid}` (+ `invoices`, `customers`), jen Admin SDK; do `activity` se nic nezapisuje. `firestore.rules` mají explicitní zákaz (výchozí zákaz platil i předtím, deploy není nutný).
- Ověřeno: tsc, eslint (jen známá varování `watch()` z react-hook-form), `next build --webpack` v kopii repa; vzorové PDF, ISDOC (validní proti oficiálnímu XSD 6.0.2, i odběratel bez IČO a adresy) a ZIP (CRC). V prohlížeči: přepínač v Uživatelích (klientské účty zablokované), položka v menu a prázdná stránka s výzvou k vyplnění údajů. Vystavení naostro neprocházeno, aby se nespotřebovalo číslo z řady.

## 2026-11-26: Kategorie bez hodnoty (v1.57.1)

- Detail kontaktu: výběr kategorie u kontaktu bez kategorie ukazoval surovou hodnotu `__none__`. Base UI Select potřebuje `items`, aby znal popisky před otevřením nabídky; doplněno v `components/prospects/category-select.tsx`. Ostatní výběry s `__none__` `items` mají.

## 2026-11-26: Formuláře webu v2 do CRM (v1.57.0)

- Poptávky z webu (`/api/leads/intake`) ukládají místo na webu (`inquiry.place`: hero, cta_bottom, kontakt, pixela, obor_hero, obor_cta, o_nas, exit), stránku, obor a u chatu Pixely posledních 5 otázek (`inquiry.chatQuestions`). Popisky v `lib/web-places.ts`. Řádek „Odkud: …" z poznámky se odstraňuje stejně jako „Zdroj: …".
- Detail kontaktu: karta Poptávka z webu ukazuje místo, stránku, obor a otázky z chatu. Pohled Poptávky z webu má počty a filtr „Podle místa".
- Nová kolekce `webFeedback` a stránka **Zpětná vazba z webu** (`/web-feedback`, Obchod, admin a member): odpovědi z dotazu při odchodu, počty podle důvodu, filtr „Jen s textem", hledání. Příjem `POST /api/web-feedback/intake` (stejné tajemství jako poptávky). Odpověď s kontaktem založí i kontakt v Oslovení (`inquiry.place=exit`, notifikace `lead.web`), text bez kontaktu pošle notifikaci `feedback.web` (nové téma v profilu).
- `firestore.rules`: `webFeedback` jen admin SDK. Po nasazení `firebase deploy --only firestore`.
- Web (spx-web v2.0.0) posílá nová pole a zpětnou vazbu; CRM nasadit dřív než web.
- Jedno tajemství s webem: `/api/submissions/notify` přijímá i `WEB_LEAD_INGEST_SECRET` (starší `SUBMISSION_NOTIFY_SECRET` platí dál, jde smazat). Web má místo 12 proměnných 3 (CRM_URL, WEB_LEAD_INGEST_SECRET, OPENAI_API_KEY).
- Ověřeno: tsc (chyby jen ve starých `.next/types`), eslint čistý, schémata na vzorových datech přes tsx. Build a prohlížeč neověřeny (bez dev serveru).

## 2026-11-23: Výraznější hledání (v1.55.0)

- Horní lišta: hledání jako hlavní prvek (široké bílé pole, lupa v primární barvě, zkratka ⌘K / Ctrl K podle systému), na mobilu ikona lupy (dřív na mobilu chybělo).
- Okno hledání: větší, nahoře obrazovky, bez dotazu nabízí přechod na stránky z menu (podle role), dotaz filtruje i stránky; nápověda kláves dole. Oslovení vede na detail kontaktu.
- `/api/search`: bez diakritiky a velikosti písmen, klienti i podle domény vizitky/webu (domain, primaryHost, hostnames).
- Plátno tlumenější (`oklch(0.974 0.003 200)`, téměř neutrální). Dashboard: karty měly `bg-gradient-to-br`, kterou tailwind-merge bral jako barvu a mazal `bg-card` (na plátně byly průhledné), opraveno na `bg-linear-to-br`.

## 2026-11-23: Layout: plátno a bílé povrchy (v1.54.0)

- Token `--canvas` (světle šedá s nádechem teal, v tmavém režimu navy): menu, horní lišta i pozadí stránek bez dělicích čar. Box obsahu zrušen, šířka dál max. 1600 px.
- Bílé jsou jen povrchy: tabulky (`rounded-xl border bg-card`), karty a formulářová pole (`bg-card` místo průhledného). Podklad záložek `bg-foreground/6`, aby byl vidět na plátně.
- Menu přesunuto do `lib/nav.ts` (`navGroups`, `navMatch`). `PageHeader` ukazuje drobečky sekce › stránka automaticky, titulek jako FormPage (`font-heading`, md:text-3xl). Seznamy Klienti, Fakturace, Náklady, Domény, Backlog, Podklady a Nastavení převedeny na `PageHeader`; podstránky Nastavení mají `h1` ve stejném stylu.
- Pozor: dev server nenačetl změnu `globals.css` (nové proměnné), je potřeba ho restartovat.

## 2026-11-23: Přehlednější seznam klientů (v1.53.0)

- Sloupec Klient: iniciály (u firmy ikona), jméno, pod ním značka nebo kontakt a e-mail. Samostatné sloupce Značka a E-mail zrušeny.
- Stav klienta jen jako výjimka u jména (Onboarding, Pozastavený, Odešlý). Filtr stavu zůstává.
- Nový sloupec Vizitka (přehled Vizitky): tečka se stavem nasazení a hlavní adresa, u živé jako odkaz; víc vizitek „+N“.
- HUB stručně: „HUB · počet funkcí“ (výčet v nápovědě), bez pozvánky upozornění „Nepozván“.
- Paušál ve dvou řádcích (tarif, cena), aktivita relativně (dnes, včera, před N dny), tabulka bez rámečku a s vyššími řádky. Mobilní karty stejně.

## 2026-11-23: Obsah CRM jako box uprostřed (v1.52.0)

- Menu vlevo a horní lišta zůstávají přes celou šířku. Od `lg` je obsah stránky box uprostřed bílého pozadí (max. 1600 px, zaoblení a rámeček, bez stínu). Menší displeje beze změny.
- Nasazení vizitky přes celou šířku: dvě karty vedle sebe (Adresy se záložní adresou, Nastavení vizitky), upozornění s ikonou, prázdný stav adres, synchronizace všech vizitek pod nimi.

## 2026-11-23: Nasazení vizitek z CRM (v1.51.0, příprava spx-dbc 2.0.0)

- Plán v spx-dbc `spec/plans/v2-jeden-projekt/v2-plan.md`: všechny vizitky v jednom Vercel projektu, poradce podle domény, CRM řídí nasazení.
- U vizitky nová stránka Nasazení (`/clients/[id]/instances/[instanceId]/deployment`, admin a member, ikona raketky v záložce Služby): adresy s hlavní adresou (k doméně se přidá i www, ostatní 308 na hlavní), stav ve Vercelu a doporučený DNS záznam, záložní adresa `vizitka.solopixel.cz/<slug>` s Náhledem, e-mail pro poptávky, měřicí ID GA4, ověření Search Console, weby pro iframe.
- `lib/vercel.ts` (domény projektu, konfigurace DNS, Global Config), `lib/card-deploy.ts` (mapa `cards` z instancí, synchronizace domén), `lib/card-hosts.ts` (normalizace adres). Mapa se přepisuje i po vytvoření vizitky, změně stavu nebo slugu a archivaci. Admin má „Synchronizovat všechny vizitky“ (`POST /api/instances/sync`).
- Bez env `VERCEL_TOKEN`, `VERCEL_TEAM_ID`, `VERCEL_CARDS_PROJECT_ID`, `VERCEL_GLOBAL_CONFIG_ID` se ukládá jen do Firestore. Env doplní Lukáš po založení projektu vizitek a Global Config.
- Větev `v1.51.0`.

## 2026-11-19: Chat v Backlogu a kalendář na mobilu (v1.50.0)

- Větev `v1.50.0` z devel (po vydání 1.49.0): přenesený chat u úkolů z nemergnuté `v1.48.0` (cherry-pick 9d0158c) a kalendář na mobilu po dnech (šipky, týdenní pás s tečkami, měsíční mřížka až od `sm`).

## 2026-11-19: Kalendář událostí a ranní souhrn

- Nová stránka Kalendář (`/calendar`, admin a member). Ukazuje měsíc s událostmi, seznam po termínu, vybraný den a příštích 7 dní. Události se počítají z dat CRM (`lib/calendar.ts`): vystavit fakturu z předplatného, splatnost a po splatnosti, obnovení domén, konec akce, roční platby služeb.
- Faktura vystavená „Z předplatného“ posune `nextInvoiceAt` o období a uloží `billingPeriodAt`. Storno nebo smazání ho vrátí. Dřív se příští fakturace při ručním vystavení neposouvala.
- Ranní souhrn: cron `/api/cron/calendar` (5:00 UTC) nahradil `domain-renewals`. Každý admin a member dostane notifikaci, push a e-mail (vypnutelný v Kalendáři). Souhrn obsahuje i vše nedodělané z minulých dnů. `calendarDigests` brání dvojímu odeslání, `settings/calendar` ukládá poslední běh a kalendář varuje, když cron neproběhl.
- Odběr v Google Kalendáři: každý uživatel si vytvoří soukromý odkaz (`calendarFeeds`, ICS na `/api/calendar/ics/{token}`).
- Dashboard přestavěný na přehled: „Ahoj {jméno}“ (5. pád, `lib/vocative.ts`), datum a věta o tom, co je dnes k vyřízení. Karta „Dnes“ (týden, po termínu, na dnešek, čeká na tebe, příští dny) je na mobilu první, na širokém displeji vpravo. „Čeká na tebe“ = zprávy klientů z HUBu bez odpovědi týmu a nezpracované podklady, follow-upy jsou v agendě podle termínu. Přehled pro řízení ve čtyřech oblastech: Peníze (MRR, vyfakturováno, zaplaceno, náklady, zůstává, nezaplaceno, po splatnosti), Klienti, Obchod, Provoz (Backlog, na mně, urgentní, podklady, domény, weby bez měření). KPI dlaždice a samostatné karty upozornění nahradily oblasti, velké grafy nahradily čtyři malé dlaždice s vývojem za rok nad oblastmi (`trend-tiles.tsx`, vlastní SVG bez recharts). Po splatnosti se počítá podle `dueAt`, i bez fakturačního cronu. Obchodník vidí své klienty, oslovení a domény, bez peněz a provozu.
- Notifikace jsou osobní: přesunuté z Nastavení pod avatar (`/profile/notifications`, stará adresa přesměrovaná). Každý admin a member si zaškrtne, co mu chodí (`users.notificationPrefs`: poptávky, podklady, HUB, otevřené e-maily, automatická fakturace, ranní souhrn, souhrn e-mailem). Dřív chodily události jen adminům. HUB (`lib/team-notify.ts`, 1.46.0) posílá podle `notificationPrefs.hub`. Nastavení obsahuje jen věci CRM.
- Po nasazení spustit `firebase deploy --only firestore` (rules pro `calendarFeeds` a `calendarDigests`).
- Faktury po termínu v kalendáři: do 1.49.0 ruční faktura `nextInvoiceAt` neposouvala, takže svítila stará období. Skript `scripts/align-next-invoice.ts` ho srovná podle posledních vystavených faktur (období = fakturační den nejblíž vystavení; dry-run, pak `--execute`). V kalendáři přibylo „Už vyfakturováno“ (posun o období bez faktury, s Vrátit zpět).
- Větev `v1.49.0`.

## 2026-11-13: Funkce HUBu v záložce Služby, Vyhledávání jako funkce

- Nová funkce HUBu `search` (Vyhledávání, data z Google Search Console). Nezávisí na Statistikách, výchozí stav vypnuto.
- Funkce HUBu se spravují v kartě „SoloPixel HUB“ nahoře v záložce Služby: stav pozvánky a přihlášení, tlačítko pozvánky, přepínače po skupinách (Měření, Obsah) s popisem a závislostí. Popisy a skupiny jsou v `lib/hub-features.ts`.
- V hlavičce klienta zůstal jen čip „HUB · N funkcí“, který otevře záložku Služby.
- Hub od 1.44.0 skrývá v menu funkce, které klient nemá zapnuté. Nasadit core před hubem.
- Větev `v1.47.0`.

## 2026-11-12: SoloPixel HUB i pro klienty jen s webem

- Pozvánku do HUBu („Odeslat klientovi → SoloPixel HUB“) jde poslat každému klientovi s vizitkou nebo webem, dřív jen s vizitkou. Přepínače funkcí v hubu se u klienta s webem ukážou i před pozvánkou.
- Text pozvánky mluví o vizitce nebo webu.
- Web v CRM (Služby) může mít nepovinný slug („Slug pro reference“). Podle něj hub zakládá reference webu, bez slugu je web bez referencí.
- Hub na své straně otevírá Statistiky a Reference i pro web (spx-hub). Prvním takovým klientem je Ladislav Lukáč (povinnerucenizde.cz).
- Větev `v1.46.0`.

## 2026-11-11: IČO z podkladů u klienta

- Formulář podkladů na webu IČO sbírá (povinné, 8 číslic), ale v CRM nebylo vidět. Po vyplnění (`/api/submissions/notify`) se propíše do `clients.ico`, když klient IČO ještě nemá (`lib/submission-ico.ts`).
- Detail klienta bez vlastního IČO ukáže IČO z posledních podkladů s poznámkou „z podkladů, ke klientovi neuloženo“ (starší podklady bez migrace). Detail podkladů IČO ukazuje (štítek s odkazem do ARES).
- Větev `v1.45.0`.

## 2026-11-11: Úkoly zrušeny, nahradil je Backlog

- Odebráno: menu Úkoly, `/tasks` (stránky, modály, API), cron `task-reminders` (i z `vercel.json`), záložka a dlaždice Úkoly u klienta, rychlá akce na nástěnce, výchozí stránka v profilu, Nastavení → Onboarding (`templates/onboarding`) a zakládání onboarding úkolů u nového klienta, kontrola úkolů při mazání ticketu.
- `/tasks` a `/ukoly` přesměrují na `/backlog`. Rules pro `tasks` a 3 indexy odebrány, po nasazení `firebase deploy --only firestore` (smazání indexů potvrdit). Data v kolekci `tasks` zůstala.
- Větev `v1.45.0`.

## 2026-11-11: Faktura „Vystaveno“ místo „Odesláno“

- Stav faktury `sent` znamená vystavenou fakturu čekající na platbu, ne odeslaný e-mail. V UI a exportu se jmenuje „Vystaveno“, data beze změny.
- Vystavená faktura bez e-mailu má vedle šedý štítek „Zatím neodesláno“ (seznam, karta klienta, detail); po odeslání ukazuje stav e-mailu jako dřív.
- Větev `v1.45.0`.

## 2026-11-10: Filtry Backlogu přežijí refresh

- Karel si vyfiltroval svoje tickety a po refreshi byl filtr pryč. Nový hook `lib/hooks/use-persistent-filters.ts`: stav filtrů žije v URL (`?assignee=…&client=…`) a zároveň v localStorage (`spx-filters:<klíč>`). Při příchodu bez parametrů se použije uložený stav, **URL má přednost** — odkaz na vyfiltrovaný seznam vede vždy na to samé.
- Do URL se píše přes `history.replaceState` (Next.js History API), ne `router.replace` — filtrování je čistě klientské, takže se nedotazuje server a historie prohlížeče se neplní.
- Okrajové případy: první návštěva = výchozí hodnoty; hodnota mimo aktuální nabídku (smazaný klient, deaktivovaný řešitel, „Interní“ u obchodníka) se zahodí a nad lištou se objeví vysvětlení místo prázdné nástěnky; čtení i zápis do localStorage v try/catch (privátní okno, zakázané úložiště).
- Backlog (`components/tickets/tickets-page-client.tsx`): šest `useState` nahradil hook, přidáno „Zrušit filtry“ (jen když je něco vyfiltrováno), přepnutí nástěnka/seznam už nezahazuje parametry z URL. Nástěnka a archiv mají vlastní uložený stav, klíč obsahuje uid (sdílený prohlížeč).
- Hook je sdílený záměrně, ale zapojený jen v Backlogu — Oslovení, Klienti a Aktivita mají stejnou lištu a jsou na řadě po domluvě (Úkoly mezitím zrušeny).
- Větev `feat/backlog-filtry-pamet`, verze 1.46.0 (1.45.0 mezitím vydána jinou větví). Lint a build čisté; Karel ověřil filtr v URL lokálně, zapamatování přes localStorage zatím neověřeno.
- Pozn.: dev server lokálně padal na přihlášení — Norton Web/Mail Shield rozšifrovává TLS a `firebase-admin` neověřil certifikát Google API. Řeší `NODE_EXTRA_CA_CERTS` s Nortonovou CA (nastaveno v uživatelském prostředí, mimo repo).

## 2026-11-10: Spolehlivější notifikace

- Push chodily na mobil hromadně: `web-push` posílal výchozí naléhavost normal a TTL 4 týdny, telefon je pak drží do probuzení. `lib/push.ts` posílá `urgency: high`, `TTL: 1 den`.
- PC: push je per zařízení (Nastavení → Notifikace). Zvoneček ukáže odkaz „Zapnout“, když ho zařízení nemá, a při záložce na pozadí bez push ukáže systémové upozornění sám.
- Větev `v1.44.1`.

## 2026-11-10: Formuláře nákladů v modálu

- Společný obal `components/form-modal.tsx` (`FormModal`): hlavička jako u detailu ticketu (otevřít na celé stránce, zavřít), fokus do prvního pole, kontext `useInFormModal()`. V modálu „Zrušit“ ve `FormActions` modál zavře a formuláře po uložení dělají `replace` místo `push`.
- Náklady: Nová služba, Upravit službu a Zapsat platbu jako modál (`@modal/(.)costs/…`), napřímo zůstávají stránky; načítání dat sdílí `lib/cost-routes.ts`. Nový ticket přešel na `FormModal`.
- Pak všechny formuláře: `FormPage` je klientská a pod `FormModalScope` se vykreslí jako `FormModal`. Modální routy `@modal/(.)…` jen obalí existující stránku (Backlog nový/úprava, klienti a jejich domény, služby, zakázky, předplatné, náklady, domény, faktury, prospekty, úkoly). Formuláře berou `useFormRouter()` (v modálu `push` = `replace`), faktury přešly na `FormPage` (`full`).
- Náklady: typ platby „Jednorázová platba“ (`billing: once`): částka se počítá jen v měsíci data platby (`startedAt`), do měsíčního plánu a kategorií nevstupuje, bez „Zrušeno k“.
- Náklady po měsících: výběr měsíce v hlavičce řídí dlaždice (skutečnost, plán, zbývá z MRR), kategorie, graf (zvýraznění, klik vybere měsíc), platby i služby (aktivní v měsíci, ostatní na tlačítko). Nástěnka má dlaždici Náklady tento měsíc (skutečnost + plán). Sdílené `loadCostData` (lib/cost-routes.ts), `costsInMonth`, `planForMonth` (lib/costs.ts).
- Větev `v1.44.0`, verze 1.44.0.

## 2026-11-10: Nový ticket v modálu

- „Nový ticket“ hlásil 404: modál detailu `@modal/(.)backlog/[id]` zachytil i `/backlog/new` jako ticket s ID „new“. Nová routa `@modal/(.)backlog/new` ukáže formulář v modálu po vzoru detailu (otevřít na celé stránce, zavřít), po vytvoření se otevře detail nového ticketu. Napřímo zůstává stránka `/backlog/new`.
- `FormActions` umí Zrušit bez odkazu (`onCancel`), `TicketForm` má `inModal`.
- Větev `v1.43.0`.

## 2026-11-10: Připomenutí podkladů

- Nová e-mailová šablona „Připomenutí podkladů“ (`lib/email-templates/cardform-reminder.ts`, design jako formulář podkladů), předmět editovatelný v Nastavení → E-mailové šablony (`templates/cardform-reminder-email`).
- Ve formuláři podkladů u klienta tlačítko Připomenout, když existuje nevyplněný odkaz: `POST /api/card-tokens/[token]/remind` pošle připomenutí se stejným odkazem, zapíše `cardFormEmails` s `kind: "reminder"` a aktivitu u klienta. „Poslat znovu“ dál vytváří nový odkaz.
- Všechny e-mailové šablony na jednom místě: Email marketing → Šablony má sekci Hotové šablony (Oslovení, Follow-up, Formulář podkladů, Připomenutí podkladů, Předání vizitky; registr `lib/email-templates/system.ts`, úprava na `/email-marketing/system/[key]`, jen admin). Z Nastavení dlaždice zmizela, `/settings/templates` přesměrovává.
- Poslat e-mail ze šablony je u klienta modál (`components/clients/send-email-dialog.tsx`) místo routy `/clients/[id]/send/email`: hotové šablony pro klienty (`system:<key>`) i vlastní, oslovení, odkaz vložený ručně, předmět a živý náhled vedle formuláře.
- Větev `feat/pripominka-podkladu` z devel, verze 1.43.0. Lint a build čisté, e-mail ověřen screenshotem, skutečné odeslání neověřeno.

## 2026-11-09: Odkazy ve vlákně se Zpětnou vazbou

- Lukáš chce klientovi posílat odkaz na preview jako text („zde je ukázka“). Ve zprávách (CRM vlákno, popis ticketu, HUB, e-mail s odpovědí) je `[text](https://…)` klikací odkaz s textem, holá adresa je odkaz sama. Jen http(s), bez HTML (`lib/message-links.ts`, stejný soubor ve spx-hub). E-mail: odkaz v HTML, v prostém textu „text (adresa)“.
- Odpověď v CRM: tlačítko Odkaz udělá z označeného textu `[text](https://)` a dá kurzor na adresu.
- Na větvi `feat/backlog`, verze 1.42.0; hub `fix/stav-code-review` 1.40.0 (test `tests/message-links.test.ts`, testy hubu 12/12).

## 2026-11-09: Tickety jsou Backlog (Kanban)

- Lukáš chtěl z ticketů jednoduchý Kanban, ve kterém pracuje i s bratrem: sloupce Úkoly, Zpracovává se, Code review, Čekání na klienta, Hotovo (Test sloučil s čekáním na klienta), datum vzniku a priorita na kartě, tickety z HUBu i interní bez klienta.
- Větev `feat/backlog` z `origin/devel`, verze 1.41.0. Sekce `/backlog` (přesměrování z `/tickets/*`), výchozí nástěnka (`components/tickets/backlog-board.tsx`, @dnd-kit/core), `?view=list` tabulka. Přetažení karty nebo menu „Přesunout do“ uloží stav hned (PATCH). Řazení ve sloupci: priorita, pak nejstarší. Hotovo ukazuje 14 dní, starší pod tlačítkem.
- Filtry: Kdo (Já, ostatní, Nepřiřazeno), klient včetně Interní, priorita, typ, zdroj. Hodnoty stavů v datech zůstávají, jen názvy v CRM (`lib/ticket-labels.ts`), bez migrace; `closed` patří do Hotovo. Nový stav `code_review`: HUB ho klientovi ukazuje jako „Řešíme“ (spx-hub `fix/stav-code-review`).
- Interní ticket: `clientId` nepovinné (formulář „Interní“, ne obchodník a ne ticket z HUBu). PATCH umí smazat klienta i vizitku (`null`), obchodník smí měnit jen tickety vlastních klientů, neplatný stav odmítne. Aktivita píše název stavu.
- Detail: z aplikace se otevírá jako modál nad stránkou (intercepting route `app/(app)/@modal/(.)backlog/[id]`, `[...catchAll]` modál zavře při přechodu jinam), načtení adresy napřímo ukáže stránku. Tlačítka Kopírovat odkaz, Otevřít na celé stránce, Upravit, Archivovat. Vpravo stav, řešitel a priorita (mění se rovnou), klient, vizitka, typ, zdroj, kdo a kdy založil, kdy upraveno; vlevo popis, přílohy, odkazy, pull requesty (`prLinks`, víc odkazů, GitHub jako „spx-core #145“, počet na kartě) a vlákno s klientem. Úprava z modálu (`?from=board`) se vrací na nástěnku. Sdílený loader `loadTicketView`.
- Ověřeno: tsc, lint, build, nástěnka a detail na testovacích datech (desktop, mobil, tmavý režim, tažení).

## 2026-11-07: E-maily klientům k ticketům ručně

- Změna stavu ticketu z HUBu už klientovi neposílá e-mail ani push, jen ticket v HUBu označí jako nepřečtený.
- Detail ticketu (stav Čeká na klienta / Vyřešený): tlačítko „Poslat e-mail“ (`POST /api/tickets/[id]/notify`), u něj kdy naposledy odešel (`clientNotified`), aktivita „E-mail klientovi: …“. Chyba (chybí e-mail klienta, `HUB_URL`, Resend) se ukáže v toastu.
- Odpověď ve vlákně: zaškrtávátko „Poslat i e-mailem“ (výchozí zapnuté), bez něj jen do HUBu.
- Ověřeno: tsc, lint, build, `notifyHubClient` odeslal na `delivered@resend.dev`. Větev `feat/ticket-emaily-rucne` z `origin/devel`, verze 1.40.0.

## 2026-11-06: Favicona v prohlížeči

- CRM v tabu nemělo faviconu: `metadata.icons` v `app/layout.tsx` uvádělo jen `apple` a tím přebilo `app/icon.svg`, v HTML chyběl `<link rel="icon">`. Doplněno `icons.icon: /icon.svg`, ověřeno v HTML.
- Větev `fix/favicona` z `origin/devel`, verze 1.39.2.

## 2026-11-06: Kampaně neodešly všem

- Kampaň „Novinka – Reference“ na „DBC - Aktivní klienti“ (17) odešla jen 10 lidem, 7 `failed` bez záznamu. Příčina: odesílání po 15 souběžných požadavcích, Resend (limit požadavků za sekundu) zbytek odmítl. Adresy byly v pořádku, nikdo nebyl odhlášený.
- Větev `fix/kampane-odesilani` z `origin/devel`. Odesílání přes Resend batch API (`sendBatchEmails`, `batchValidation: 'permissive'`, opakování při 429), sdílená logika `lib/marketing/send-campaign.ts`. Neodeslané se ukládají jako `campaignEmails.status: 'failed'` s `error`.
- Detail kampaně: dlaždice Neodesláno, důvod u příjemce, upozornění „N lidem ze seznamu e-mail neodešel“ s tlačítkem Doposlat (`POST /api/marketing/campaigns/[id]/resend`, jen komu ještě neodešel). Ověřeno odesláním 20 e-mailů na testovací adresy Resendu (16 OK jedním požadavkem, 4 neplatné adresy s důvodem).
- Verze 1.39.1.

## 2026-11-06: Zpětná vazba z HUBu do ticketů

- Lukáš chtěl v HUBu sekci „Zpětná vazba“ na nápady a hlavně zadání změn na vizitce (když nejsme k dispozici, posíláme klienty tam), s přehledem v CRM. Rozhodl: klient vidí stav a historii, změny zatím bez limitu podle tarifu, vlákno odpovědí ano.
- Novou kolekci nezakládáme, jsou to tickety: nové typy `idea` (Nápad) a `feedback` (Zpětná vazba), `source: 'hub'`, `createdByEmail`, přílohy jako objekty (`TicketFile`), stav vlákna (`messageCount`, `lastMessage*`, `unreadByTeam`, `unreadByClient`) a podkolekce `tickets/{id}/messages` (data-model).
- Větev `feat/zpetna-vazba` z `origin/devel`. Seznam ticketů: štítky HUB a Nové, filtr Odkudkoli / Z HUBu / Z CRM. Detail: přílohy (náhledy fotek), vlákno s klientem a odpověď (`POST /api/tickets/[id]/messages`); otevřením se ticket označí jako přečtený.
- Klientovi (`lib/ticket-hub.ts`): odpověď a přepnutí na „Čeká na klienta“ nebo „Vyřešený“ pošle e-mail z adresy odesílatele v profilu (`lib/email-templates/ticket-update.ts`, odkaz `HUB_URL/feedback/{id}`) a push (`hubNotifications.push.tickets`, `pushToHubClient` v `lib/hub-push.ts`).
- Hub: spx-hub `feat/zpetna-vazba` 1.36.0. Verze 1.39.0. Rules, Storage rules ani indexy beze změny (zápis jen Admin SDK, dotaz hubu používá index `clientId + createdAt`).

## 2026-11-05: Náklady provozu

- Lukáš chtěl přehled, kolik stojí provoz webů a vizitek (Google Cloud, Vercel, domény, OpenAI, Claude). Rozhodl: evidovat plán i skutečné platby, jen celkový přehled (bez rozpočtu na klienty), bez faktur dodavatelů.
- Větev `feat/naklady` z `origin/devel`. Nová stránka `/costs` (menu Finance, admin a member): plán za měsíc a rok, skutečnost za aktuální měsíc, zbytek z předplatného (MRR minus plán), graf 12 měsíců po kategoriích, plán podle kategorií, platby za vybraný měsíc (zápis spotřeby), seznam služeb, blížící se roční platby a obnovení domén.
- Kolekce `costServices` a `costPayments` (data-model, rules jen Admin SDK). Kurz ČNB (`lib/cnb.ts`) ke dni platby, plán aktuálním kurzem. Výpočty v `lib/costs.ts`, MRR vytažené do `lib/mrr.ts` (sdílí dashboard).
- Domény klientů i naše: nové pole `domains.price` (Kč za rok) ve formuláři domény. V plánu poměrnou částí na měsíc, ve skutečnosti celou cenou v měsíci obnovení.
- Verze 1.38.0. Po nasazení `firebase deploy --only firestore` (rules nových kolekcí), z mergnutého `main`.

## 2026-11-04: Kontrola měření webů (GA4, Search Console)

- Lukáš chtěl u služeb klientů vidět, jestli je web napojený na Google Analytics a Search Console, a ručně to odklikat (statistiky webů v HUBu bez toho nejdou).
- Větev `feat/mereni-sluzeb` z `origin/devel`. `instances.ga4ConnectedAt` a `searchConsoleConnectedAt` (jen weby), přepínají se klikem v záložce Služby (`PATCH /api/instances/[id]` s `ga4Connected` / `searchConsoleConnected`, záznam do aktivity). U zaškrtnutého GA4 bez Property ID upozornění.
- Dashboard (admin, member): karta „Weby bez měření“ s odkazem na Služby klienta. Offline a archivované weby se nepočítají, vizitky se nekontrolují.
- Verze 1.37.0. Rules a indexy beze změny (dotaz `where type == web` stačí jednopolový index).

## 2026-11-04: Správa domén

- Lukáš chtěl přehled všech domén (má je u Wedosu) s expirací a přiřazením ke klientům. Data zadává ručně, napojení na Wedos WAPI zatím ne (vyžaduje povolené IP, Vercel nemá pevnou).
- Větev `feat/sprava-domen` z `origin/devel`. Nová stránka `/domains` (menu Provoz, admin a member): souhrn po expiraci / do 30 dnů / bez klienta, filtry, hledání, řazení podle expirace, nepřiřazenou doménu jde přiřadit klientovi přímo v tabulce. Nová a úprava domény na `/domains/new` a `/domains/[id]/edit` s výběrem klienta.
- `domains.clientId` může být `null` (data-model). API, cron připomínek i widget na dashboardu s tím počítají (nepřiřazené vidí jen admin/member, odkaz vede do správy domén).
- Detail klienta: u domén v hlavičce i expirace („do 12. 3. 2027“, naléhavé červeně).
- Verze 1.36.0 (1.35.0 má `feat/notifikace-faktury`, zatím mimo devel). Rules a indexy beze změny.

## 2026-11-04: Přednášky zjednodušené (#25)

- Lukáš chtěl přednášky jinak: lektor v hubu plánuje akce (chystané / proběhlé), nahrává materiály (prezentace, dokumenty, prospekty) a na konci ukáže QR. Posluchač na vizitce dá Líbila / Nelíbila, napíše, co si odnáší, a kdo chce materiály, nechá e-mail. Hvězdy, signály podezřelosti, veřejné shrnutí na vizitce a denní cron pryč.
- Větev `feat/prednasky-jednoduse` z `origin/devel`. Funkce se v CRM jmenuje „Přednášky“, `firestore.rules` beze změny.
- `spec/context/data-model.md`: nový tvar `lectures` (materiály, poznámky, 7 dní na hlasování) a `lectureRatings` (liked, takeaway, volitelný e-mail se souhlasem).
- Verze 1.34.1. Hlavní část ve spx-hub a spx-dbc (`feat/hodnoceni-prednasek`), progress v hubu: `spec/hodnoceni-prednasek-progress.md`.

## 2026-11-04: Hodnocení přednášek (#25), přepínač a rules pro spx-hub

- Zadání `spec/assign/zadani-hodnoceni-prednasek.md` (stejné ve spx-core, spx-hub a spx-dbc), režim bez dozoru.
- Větev `feat/hodnoceni-prednasek` z `origin/devel` (lokální stav 828adb6, z kontejneru nejde fetch). Bez důvěry referencí (#23): Lukáš 4. 11. rozhodl, že reference se zatím staví jednoduše. Původní větev na `feat/reference-duvera` zůstala lokálně jako `zaloha/hodnoceni-prednasek-s-duverou`.
- `lib/hub-features.ts`: nová funkce `lectures` „Hodnocení přednášek“. Přepínač v detailu klienta je obecný, objeví se sám. Na tarif vázaná není.
- `firestore.rules`: kolekce `lectures` a `lectureRatings` jen pro Admin SDK (spx-hub). Kontakty posluchačů se v CRM nezakládají.
- `spec/context/data-model.md`: obě kolekce, `clients.hubFeatures.lectures`, audit a limity.
- Verze 1.34.0 (navazuje na 1.33.0 z `feat/akce-sleva-do`, už v `devel`). Hlavní část je ve spx-hub, progress tam: `spec/hodnoceni-prednasek-progress.md`.
- Po nasazení: `firebase deploy --only firestore` (rules), a to **z mergnutého `main`**, ne z větve.

## 2026-10-30 — QR kód k promo kódu

- Pokyn Lukáše: QR na leták, po naskenování formulář na webu rovnou s promo kódem. Větev `feat/promo-qr` z `feat/odebrat-provize`.
- Nastavení → Promo kódy: u každého kódu tlačítko QR, dialog s náhledem, odkazem (kopírovat, otevřít) a stažením SVG (tisk) a PNG 1024 px. QR černý na bílém s okrajem, korekce M. Generuje se v prohlížeči knihovnou `qrcode`, nic se neukládá.
- Odkaz `/cs/kontakt?promo=KOD&utm_source=qr#form` (`lib/promo-url.ts`); poptávka tak má zdroj `qr` a kód. Web to umí ve spx-web `feat/promo-z-url` (nasadit spolu nebo dřív).
- Ověřeno v Chromiu na dočasné stránce (desktop i mobil), stránka smazána.
- Verze 1.31.0.

## 2026-10-30 — Safari: rozepsané formuláře se neztratí, nová verze se jen nabídne

- Hlášení Lukáše: v Safari na MacBooku se rozepsaný ticket po čase sám obnoví a data zmizí. V kódu CRM nic periodicky neobnovuje, jediný programový reload byl v `sw-register` po `controllerchange` (nová verze service workeru); Safari se u SW chová nespolehlivě. Druhá možná příčina je reload záložky Safari kvůli paměti.
- `sw-register`: místo automatického `location.reload()` trvalý toast „Je dostupná nová verze CRM“ s tlačítkem Obnovit.
- Nový hook `lib/hooks/use-form-draft.ts`: koncept formuláře v localStorage (`spx-draft:*`), ukládá se až po první ruční změně (ne při programovém předvyplnění), po znovunačtení se vrátí s toastem „Obnoven rozepsaný koncept“ a volbou Zahodit; po uložení nebo „Zrušit“ se maže, starší než 7 dní se ignoruje. `FormActions` má nový `onCancel`.
- Zapojeno do formulářů ticketu, úkolu, klienta, domény, instance, zakázky, předplatného a faktury (nové i úpravy; klíč podle ID záznamu nebo kontextu nového).
- Ověřeno v Chromiu na dočasných stránkách: ticket (pole i odkazy) a faktura (víc položek) se po reloadu obnoví, Zahodit koncept smaže a nezaloží znovu. Safari samotné neověřeno.
- Verze 1.30.1.

## 2026-10-30 — Dashboard: bez Moje úkoly, Blížící se fakturace a Aktivity, nové KPI a grafy

- Pokyn Lukáše: na dashboardu je nechce. Odebrán hero widget **Moje úkoly** i karta **Blížící se fakturace**; server už nenačítá `tasks` a nepočítá nadcházející fakturace.
- Zůstává: rychlé akce (vč. + Úkol), Faktury po splatnosti, Blížící se obnovení domén, Dnešní follow-upy, KPI a grafy.
- KPI okénka (`StatCard`) propracovanější: barevná ikona, jemný barevný přechod a linka nahoře, větší hodnota a doplňující řádek (např. MRR „ročně …“, zakázky „N zakázek k vyfakturování“). Druhá řada má 3 okénka.
- Jeden graf s přepínači rozdělen na dva (`DashboardCharts`): **Finance za 12 měsíců** (vystaveno vs. přijato, sloupce vedle sebe, součty v hlavičce) a **Klienti a předplatná** (plochy, legenda s aktuální hodnotou slouží jako přepínač). Bez popisků nad body a bez přepínače sloupce/čáry, měsíce česky.
- Odebrána i karta **Aktivita** (poslední aktivita); server už nenačítá `activity` ani `users`. Celá historie zůstává na `/activity`.
- Upozornění (po splatnosti, domény, follow-upy) mají počet sloupců podle počtu karet, takže vedle nich nezůstává prázdno. Grafy jsou vedle sebe od šířky xl (1280 px), na užším displeji a mobilu pod sebou přes celou šířku (výška 260 px).
- Sales na dashboardu vidí jen rychlé akce a upozornění (KPI a grafy byly vždy jen pro admin/member).
- Ověřeno v prohlížeči na dočasné náhledové stránce s ukázkovými daty (desktop, tmavý režim, mobil), stránka smazána.
- Verze 1.30.0. Ve stejné větvi `feat/odebrat-provize`, samostatný commit.

## 2026-10-30 — Odebrání provizního systému

- Pokyn Lukáše: provize z CRM úplně pryč. Větev `feat/odebrat-provize` z `origin/devel`.
- Smazáno: stránka `/commissions` (Provize) a položka v menu i v Nastavení, `/api/commissions`, `/api/settings/commission`, `lib/schemas/commission.ts`, přesměrování `/provize`.
- Faktury: zaplacení už provizi nevytváří, storno ji nereverzuje, trvalé smazání faktury ani úklidový skript `cancel-cron-invoices` na `commissions` nesahají. Archiv: provize už neblokují trvalé smazání klienta.
- Uživatelé: pole `commissionRate` pryč ze schématu, `/api/me`, `PATCH /api/users/[id]` a profilu (Sazba provize).
- Moje vizitky (sales): zůstávají jako seznam klientů s tarifem a cenou, bez souhrnu a tabulky provizí. Komponenta přesunuta do `components/my-cards/`.
- `firestore.rules`: blok `commissions` odebrán (výchozí zákaz). `firestore.indexes.json`: oba indexy `commissions` odebrány. Stará data ve Firestore zůstávají, nic se nemazalo.
- Verze 1.29.0 (1.28.0 má `feat/web-poptavka-firma-promo`).

## 2026-10-30 — Poptávka z webu: firma a promo kódy

- Větev `feat/web-poptavka-firma-promo` z `devel`, verze 1.28.0. Navazuje na spx-web `feat/kontakt-firma-promo`.
- `/api/leads/intake`: firma do `prospects.company`, promo kód do `inquiry.promoCode`; kód se ověří a započítá v transakci se založením kontaktu, neplatný vrátí 422 `promo_invalid` a kontakt nevznikne.
- Nová kolekce `promoCodes` (ID = kód), správa v Nastavení → Promo kódy (admin): založení, platnost do data, limit použití, poznámka, vypnutí, smazání nepoužitého, seznam poptávek s kódem. `POST /api/promo-codes/validate` pro živou kontrolu z webu (tajemství `x-ingest-secret`). Rules `if false`, data model doplněn.
- Ověřeno proti emulátoru Firestore a Auth: stavy kódů, souběh na limit (2 ze 3 projdou), odmítnutí neplatného kódu bez kontaktu, admin stránka v prohlížeči (desktop i mobil). Typy a lint čisté.
- Před nasazením: `firebase deploy --only firestore`; nasadit dřív než web.

## 2026-10-30 — Recenze z Googlu na vizitce: data model

- Větev `docs/reference-google` z `devel`. `hubProjects.google = { placeId, name, address? }` (Google místo poradce, nastavuje hub). Recenze se neukládají, hub je načítá z Places API (New) do cache na 24 h a vrací ve veřejném API jako `google`; bez schvalování (Google vrací nejvýš 5 podle sebe).
- Rules beze změny (hubProjects jen Admin SDK). Navazuje spx-hub a spx-dbc `feat/reference-google`.

## 2026-10-16 — Průvodce v SoloPixel HUB: datový model

- Zadání spx-hub `spec/assign/zadani-hub-pruvodce.md` (tabule #18). Průvodce sám je ve spx-hub (`feat/pruvodce`, 1.20.0, podrobnosti v `spec/pruvodce-progress.md` hubu).
- Data model: nová kolekce `hubGuide/{clientId}` (checklist „Prvních 7 dní“ a počítadla používání průvodce), jen Admin SDK. Rules beze změny, kolekce spadá pod výchozí zákaz jako `hubLoginCodes`; doplněna do výčtu zakázaných kolekcí hubu.
- Jen dokumentace, verze se nemění. Větev `docs/hub-pruvodce` z `origin/devel`.
- Verze 2 průvodce (spx-hub 1.21.0): `hubGuide` místo `checklist` nese `tasks` (zdroj ručně / automaticky), `level` a počítadla `openFrom`, `check.<úkol>.<zdroj>`, `level`. `hubAuditLog` má nové akce `guide.task_done`, `guide.task_undone`, `guide.level` s `clientId` místo `projectSlug`.
- Uvítací okno průvodce (spx-hub 1.22.0): `hubGuide.introSeenAt` a počítadla `counters.intro`, `openFrom.intro`.

## 2026-10-15 — Rozšířené statistiky (Statistiky+): přepínač v CRM

- Zadání `spec/assign/zadani-statistiky-plus.md` (tabule #22), část spx-core, větev `feat/statistiky-plus` z `main`.
- `lib/hub-features.ts`: nová funkce `statsPlus` „Rozšířené statistiky“ (chybí = vypnuto), `hubFeaturesFrom` čte všechny funkce z `HUB_FEATURES`. Závislost `HUB_FEATURE_REQUIRES` (`statsPlus` → `stats`) a `hubFeatureDependents`.
- API `PATCH /api/clients/[id]/hub-features`: zapnutí Rozšířených statistik bez Statistik vrátí 409 s upozorněním; vypnutí Statistik vypne i Rozšířené statistiky (jeden zápis, jedna aktivita „Statistiky a Rozšířené statistiky vypnuto“).
- Detail klienta: třetí přepínač mezi Statistikami a Referencemi; bez Statistik je zašedlý a klik ukáže upozornění. Seznam klientů ukáže odznak automaticky.
- Pravidla databáze beze změny (pole v `clients`, čte server). Data model doplněn. Verze 1.27.0 (navazuje na 1.26.0 z `feat/cena-start-349`).
- Lint a build čisté. V prohlížeči neověřeno: přepnutí by zapisovalo do ostrého Firestore, ověří Lukáš na preview.

## 2026-10-15 — Cena Start (Základní) 349 Kč

- Výchozí cena tarifu Základní (na webu Start) v `lib/plans.ts` 399 → **349 Kč**, aby mezi tarify byl vždy rozdíl 200 Kč (349 → 549 → 749). Pokyn Lukáše 15. 10.
- Jen předvyplněná cena nového předplatného. Stávající předplatná a faktury beze změny (klienti si nechávají 399 Kč, rozhodl Lukáš). Bez migrace dat.
- Verze 1.26.0. Větev `feat/cena-start-349` z `origin/devel`. Web (spx-web `feat/web-redesign`) má cenu taky.

## 2026-10-14 — Přehledy klientů (Vizitky, Weby a zakázky, Zájemci) a sloupec HUB

- Stránka Klienti: místo záložek Platící / Neplatící / Všichni přehledy **Vizitky** (vizitka nebo předplatné vizitky), **Weby a zakázky** (web, zakázka nebo jiné předplatné), **Zájemci** (bez služby) a **Vše**. Odvozeno z dat (`hasCard` / `hasOther` v `app/(app)/clients/page.tsx`), klient s obojím je v obou. Výchozí Vizitky, poslední volba se pamatuje (staré hodnoty se ignorují).
- Sloupce podle přehledu (TanStack `columnVisibility`): Vizitky bez e-mailu a služeb, s Paušálem a HUB; Weby se službami a Paušálem, bez HUB; Zájemci s e-mailem, novými sloupci Obchodník a Založeno a akcí **Založit vizitku**.
- Stránka Klienti: nový řaditelný sloupec **HUB** (i v mobilních kartách). Pozvaný klient (`hubInvitedAt`) má odznak „HUB“, klient se zapnutými funkcemi bez pozvánky „Nepozván“, vedle odznaky zapnutých funkcí (`hubFeatures`: Statistiky, Reference). Řazení: pozvaní první, pak počet funkcí.
- Hub neukládá poslední přihlášení, „v HUB“ tedy znamená „dostal pozvánku“. Verze 1.23.0.

## 2026-10-14 — Pozvánka do SoloPixel HUB: aktuální text, bez dlouhých pomlček

- `lib/email-templates/hub-invite.ts`: dlouhé pomlčky v textu (HTML i textová verze, titulek, preheader, podpis) nahrazené čárkou nebo tečkou. Text aktualizovaný podle toho, co hub umí: přehled, fakturace (PDF s QR), statistiky (pokud jsou aktivní), pomoc, přidání na plochu, přihlášení odkazem i kódem; reference zatím nezmiňuje (v hubu „Připravujeme“), jen že funkce budou postupně přibývat. Místo „klientská zóna“ název „SoloPixel HUB“ (e-mail, předmět, nadpis stránky pozvánky, toast, aktivita). Verze 1.22.1.

## 2026-10-14 — Oslovení v 5. pádě v e-mailech

- `personalGreeting()` / `greetingName()` v `lib/marketing/personalize.ts`: křestní jméno v 5. pádě přes knihovnu `czech-vocative` („Jana Nováková“ → „Jano“), u firmy kontaktní osoba. Ruční oprava v novém poli klienta `greeting` (formulář „Oslovení v e-mailech“ s náhledem automatického tvaru).
- Faktura: „Dobrý den, Jano,“, firma bez kontaktní osoby jen „Dobrý den,“. Pozvánka do hubu, předání vizitky, ruční e-mail, kampaně ({{jmeno}}) a oslovení prospektů předvyplňují 5. pád.
- Ověřeno na všech klientech (správně kromě „Renturi s.r.o.“ vedené jako osoba). Verze 1.22.0.

## 2026-10-14 — Řazení v tabulkách

- Společný `useTableSort` (`lib/use-table-sort.ts`, čeština přes `Intl.Collator`, prázdné na konec, stabilní) + `SortableHead` / `SortButton` (`components/sortable-head.tsx`). Klienti přes řazení TanStack Table.
- Výchozí abecedně: Klienti, Kontakty, Moje vizitky, Uživatelé podle jména; Faktury, Tickety, Poptávky, Provize podle klienta; e-mail marketing podle názvu; v detailu klienta domény a faktury. Klik na hlavičku přepíná sloupec a směr, platí i pro mobilní kartičky. Kontakty řadí jen načtené řádky.
- Verze 1.21.0.

## 2026-10-14 — Smazání omylem založeného předplatného

- `DELETE /api/subscriptions/[id]`: jen admin a jen předplatné bez faktur (jinak 409, zrušit stavem Zrušeno), zaloguje se u klienta. Ve formuláři úpravy předplatného tlačítko Smazat s potvrzením.
- Verze 1.20.0.

## 2026-10-14 — Archivace vizitek a webů u klienta

- Ve formuláři úpravy instance (`components/clients/instance-form.tsx`) tlačítko **Archivovat**, stejně jako u zakázek: měkké smazání přes `POST /api/archive` (`collection: "instances"`), vrácení z toastu nebo v Nastavení → Archiv, trvalé smazání tam (jen admin, bez vazeb). Backend archivaci instancí uměl už dřív, chybělo jen UI.
- Archivovaná vizitka zmizí z detailu klienta i z admin náhledu v spx-hub. Navázané předplatné se nemění, je třeba ho ukončit zvlášť.
- Verze 1.19.0.

## 2026-10-08 — Zapínání funkcí klientské zóny u klienta

- `clients.hubFeatures` (`stats`, `references`): tým je zapíná přepínači v detailu klienta (skupina „Vizitka a web“, `components/clients/hub-features.tsx`). `PATCH /api/clients/[id]/hub-features`, sales jen u svých klientů, zápis do aktivity. Chybějící hodnota = vypnuto (připraveno na placený doplněk). Hub podle toho funkci ukáže, nebo zobrazí, že není aktivní.
- Verze 1.18.0.

## 2026-10-08 — GA4 Property ID u vizitky (statistiky v spx-hub)

- Instance má nepovinné pole `ga4PropertyId` (číselné Property ID z GA4, ne měřicí ID `G-…`). Formulář vizitky / webu ho validuje (jen číslice), prázdné = `null`. Hub podle něj čte statistiky přes service account `spx-hub-analytics` (role Viewer v property).
- Naplněno skriptem pro 10 vizitek (shoda `G-…` z `spx-dbc/advisors/<slug>/profile.json` s property v GA4). Bez ID zatím: novotna-monika (měří do demo.solopixel.cz), simon-josef a vizitky bez GA.
- Verze 1.17.0.

## 2026-10-06 — PDF faktur pro klientskou zónu (spx-hub)

- `GET /api/invoices/[id]/pdf` přijímá i server-to-server požadavek z hubu (`HUB_API_SECRET`, `X-Hub-Client-Id`, `lib/hub.ts` → `hubClientIdFromRequest`). Hub dostane jen vlastní fakturu klienta, ne koncept / storno. Nová env `HUB_API_SECRET`.
- Verze 1.16.0.

## 2026-10-06 — Pozvánka do klientské zóny (spx-hub), přehlednější detail klienta

- „Pozvat do hubu" (`/clients/[id]/send/hub`, akce `hub_invite`): založí / znovu použije Auth účet s claims `{ role: 'client', clientId }` (`lib/hub.ts`), pošle firemní pozvánku (`lib/email-templates/hub-invite.ts`) s odkazem `HUB_URL/login?email=…`, uloží `hubUid`, `hubInvitedAt`, `hubInvitedBy`, zaloguje aktivitu. Nová env `HUB_URL`.
- Detail klienta: badge „Pozván do hubu" / „V hubu" (podle posledního přihlášení v Auth), řádek s datem pozvánky a posledního přihlášení.
- Detail klienta: e-mailové akce v menu „Odeslat klientovi", „Upravit" obrysově v primární barvě, kontakty a vizitka/web ve dvou pojmenovaných skupinách, větší jméno.
- Archivace klienta: potvrzení opsáním jména (`ConfirmButton` nový prop `confirmPhrase`), tlačítko oranžové.
- Verze 1.15.0.

## 2026-10-06 — Přístup do SPX Core jen pro tým (příprava na spx-hub)

- Auth sdílí klientská zóna spx-hub (role `client`). `firestore.rules` + `storage.rules`: `isAuth()` / `request.auth != null` nahrazeno `isTeam()` (role admin/member/sales).
- `lib/auth.ts`: bez výchozí role `member`; netýmová role = nepřihlášený. `/api/auth/session` vrací 403 a login ukáže hlášku.
- Audit Auth účtů (2026-10-06): všichni z týmu mají roli, nikdo se nezamkne.
- Po merge nasadit: `firebase deploy --only firestore,storage`.
- Verze 1.14.1.

## 2026-09-30 — Poptávky z webu: zdroj návštěvy (UTM) a obsah poptávky

Zadání od agenta spx-web (commit `375dd5e` na `feature/reword`). Počítalo s leady, ty jsou zrušené, takže vše míří na kontakt v Oslovení (`source=web`).

- **Příjem** (`/api/leads/intake`, beze změny cesty, autentizace a odpovědí): `webInquirySchema` přijímá `utm_content`, `referrer`, `landing_page` (dosud se tiše zahazovaly; `.strict()` schéma nemělo, poptávky tedy nepadaly). Prázdný řetězec = nevyplněno, limity UTM/referrer 200 znaků.
- **Uložení:** `prospects.attribution` (`utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `referrer`, `landingPage`, chybějící `null`) a `prospects.inquiry` (obor, produkt, plán, režim, tým, odkaz, zpráva, poznámka). Z poznámky se odstraní řádek „Zdroj: …=…", který web přidává jako zálohu (vlastní věta klienta začínající „Zdroj:" zůstane). Aktivita kontaktu dál nese čitelný přepis.
- **Detail kontaktu:** karta „Poptávka z webu" (vyplněné údaje, odkaz, celá poznámka) s blokem „Zdroj" (kampaň, zdroj/médium, varianta, přišel z, první stránka). Starší poptávky kartu nemají, obsah je v aktivitě.
- **Seznam:** pohled „Poptávky z webu" (`/prospects?source=web`, všechny webové poptávky bez stránkování, bez nového indexu) se souhrnem počtů podle zdroje a kampaně; štítky zároveň filtrují. Sloupec „Zdroj" místo „Firma".
- **Upozornění:** in-app + Web Push nese zdroj („Jana · jana@x.cz · letak / print · podzim-2026"). **E-mail o nové poptávce CRM neposílá** (jen notifikace adminům); rozhodnutí na uživateli.
- `data-model.md` doplněn (`inquiry`, `attribution`). Verze 1.13.0 → **1.14.0** (feat). Lint + build čisté. **Zbývá:** nasadit, testovací poptávky z produkčního webu (s UTM i napřímo), pak je smazat.

## 2026-09-30 — Fáze 33 dokončena (D, G, H, J, K, L): žádné obsahové modály

- **33D Oslovení:** `/prospects/new`, `/prospects/[id]/edit` (`prospect-form`, po vytvoření na detail kontaktu), `/prospects/import` (CSV import, jen admin/member). Na detailu „Zapsat kontakt" a „Nemá zájem / Nedostupný" rozbalí formulář přímo v kartě Akce. Archivace kontaktu bez `confirm()`, s „Vrátit zpět".
- **33G fakturace:** `/invoices/export`. Smazání faktury = rozbalovací panel pod hlavičkou (ochrana opsáním čísla zůstává). **Storno** dřív proběhlo na jeden klik bez potvrzení, teď inline potvrzení.
- **33H email marketing:** `/email-marketing/lists/new`; záložka z `?tab=`. Mazání seznamu a šablony a odeslání kampaně (s počtem kontaktů) inline potvrzením místo `confirm()`.
- **33J provize:** „Vyplatit" rozbalí panel s částkou a poznámkou pod filtrem.
- **33K nastavení:** `/settings/users/new` (jen admin); dočasné heslo zůstane na stránce ke zkopírování (dřív jen v mizejícím toastu). Trvalé smazání v archivu = rozbalený řádek pod položkou (opsání názvu), hromadné smazání inline potvrzením.
- **33L úklid:** `Dialog` zůstává jen v Cmd+K, `Sheet` jen v mobilní navigaci. Smazán nepoužívaný `change-password-dialog` (profil má změnu hesla na stránce od fáze 18). `ConfirmButton` se na úzkých místech zalamuje.
- Verze 1.12.0 → **1.13.0** (feat). Lint (0 chyb) + build čisté. **Zbývá:** ověřit v prohlížeči.

## 2026-09-30 — Fáze 33 (A, B, E, F): detail klienta, úkoly a tickety bez modálů

Navazuje na WIP z `wip/33-routovani-bez-modalu` (převzaty `confirm-button` + `undo-toast`, odesílací routy postavené znovu nad současným detailem klienta). Spec: [`../prompts/33-routovani-bez-modalu.md`](../prompts/33-routovani-bez-modalu.md).

- **33A sdílené kameny:** `FormPage` (drobečky + šipka zpět, titulek, popis), `FormActions` (Uložit/Zrušit, na mobilu lepicí lišta dole), `ConfirmButton` (inline potvrzení, spouštěcí a potvrzovací tlačítko mají vlastní vzhled), `toastWithUndo` + nový `deferredDelete` (odložené trvalé smazání s „Vrátit zpět" pro kolekce bez archivu). Loadery `lib/client-route.ts` (guard sales + drobečky + návrat na záložku), `lib/ticket-route.ts`, `lib/form-options.ts`, `lib/subscription-data.ts` (`toSubData` sdílený s detailem).
- **33B detail klienta → routy:** `/clients/new` (i převod z Oslovení `?prospectId=`, předvyplnění na serveru), `/clients/[id]/edit`, `/send/form` (formulář podkladů, kopírování odkazu se „Zkopírováno"), `/send/deliver`, `/send/email` (dřív „vizitka k náhledu"), `/instances/new|[id]/edit`, `/domains/new|[id]/edit` (odebrání domény inline potvrzením, z tabulky zmizel koš), `/subscriptions/new|[id]/edit`, `/projects/new|[id]/edit` (archivace s Vrátit zpět). Aktivní záložka v URL `?tab=`, podstránky se na ni vracejí. Tickety v záložce klienta vedou na detail ticketu.
- **Archivace klienta:** `confirm()` → inline potvrzení (ne Undo: obnova klienta nevrací kaskádu, předplatné by zůstalo zrušené).
- **Oprava:** e-mail ze šablony při otevření přepisoval oslovení firmy na „křestní jméno" z názvu firmy (ignoroval `defaultGreeting`); na routě se bere správné oslovení.
- **33E úkoly:** `/tasks/new` (`?clientId=` z detailu klienta), `/tasks/[id]/edit`; mazání bez `window.confirm` přes `deferredDelete`. Formulář umí „Bez klienta" (jen dokud vazba není, API ji zrušit neumí).
- **33F tickety:** detail `/tickets/[id]` místo Sheetu (stav, odkazy, klient, vizitka/web, archivace s Vrátit zpět, obnova archivovaného), `/tickets/new` (`?clientId=`), `/tickets/[id]/edit`; `?from=client` vrací na klienta. Formulář nabízí vizitku/web zvoleného klienta. Archivovat smí jen admin/member (dřív tlačítko viděl i sales).
- Smazány: `client-form-dialog` (→ `client-form`), `card-form-button`, `delivery-dialog` (→ `deliver-card-form`), `marketing-email-dialog` (→ `send-email-form`), `client-task-dialog`, `client-ticket-dialog`; detail klienta už nenačítá šablony ani poslední předání.
- Verze 1.11.0 → **1.12.0** (feat). Lint (0 chyb) + build čisté. **Zbývá:** ověřit v prohlížeči (hlavně mobil), pak 33D Oslovení, 33G fakturace, 33H email marketing, 33J provize, 33K nastavení, 33L úklid.

## 2026-09-30 — Leady zrušené, klient rovnou z Oslovení

- **Leady pryč z aplikace:** smazána stránka `/leads`, `components/leads/*`, `/api/leads` + `[id]`, `lib/schemas/lead.ts`, stavové mapy; odebráno z menu, Cmd+K, hledání, dashboardu, profilu (úvodní stránka), archivu a hromadné archivace. `/leads` a `/leady` → dočasné přesměrování na `/prospects`. Rules `leads` jen čtení (data v DB zůstávají, nic se nemaže ani nepřevádí; index ponechán). Historická aktivita `lead` odkazuje na Oslovení.
- **Poptávky z webu → Oslovení:** `POST /api/leads/intake` (cesta zachovaná kvůli spx-web proxy) zakládá kontakt `source=web`, `status=new`, vlastník z env; obsah poptávky do aktivity kontaktu, notifikace na detail. Nové schéma `lib/schemas/web-inquiry.ts` přijímá i `link`, `note`, `utm_*` (dřív je Zod tiše zahazoval). Badge „Poptávka z webu".
- **Klient z Oslovení:** na detailu kontaktu „Vytvořit klienta" (místo „Převést na lead") → předvyplněný formulář klienta → `POST /api/clients` s `prospectId` (vlastník kontaktu = obchodní vlastník klienta, kontakt `converted` + `clientId`, aktivita na obou) → přesměrování na nového klienta. Stav `converted` se nově jmenuje „Klient", převedený kontakt má odkaz „Klient →" a nejde trvale smazat.
- **Onboarding úkoly při založení klienta:** `lib/onboarding.ts` (přesunuto z výhry leadu), zaškrtávátko „Vytvořit onboarding úkoly" ve formuláři nového klienta (výchozí zapnuto), platí pro ruční i převod z Oslovení.
- **Dashboard:** „Pipeline hodnota" (leady) → „Rozpracované zakázky (N)" s hodnotou; rychlá akce „Lead" → „Oslovení".
- Docs: `data-model.md`, `project.md`. Verze 1.10.0 → **1.11.0** (feat). Lint + build čisté. **Zbývá:** ověřit v prohlížeči (převod, poptávka z webu přes proxy), nasadit rules.

## 2026-09-30 — Drobnosti: IČO skryté, drobečky všude, klik při výběru

- **IČO v podkladech se nezobrazuje** (dle `data-model.md`): odstraněno z detailu i z přehledu povinných polí; seznam i detail ho do prohlížeče vůbec neposílají.
- **Drobečková navigace všude:** podstránky Nastavení (Archiv, Fakturační údaje, Uživatelé, E-mailové šablony, Notifikace, Onboarding) a Profil mají `Breadcrumbs` „Nastavení > …" se šipkou zpět; samostatné šipky zrušeny. `PageHeader` už `backHref` nemá (návrat jen přes drobečky).
- **Klik při aktivním výběru:** když je v tabulce něco vybrané, klik na řádek / mobilní kartu přepne výběr místo otevření detailu (klienti, tickety, oslovení). `useRowSelection` vrací `active`.
- Smazán nepoužívaný `lib/attention.ts`.
- Verze 1.9.0 → **1.10.0** (feat). Lint + build čisté.

## 2026-09-29 — Fáze 34C: víc předplatných a obecné tarify

- **Model `subscriptions`:** `service` (card / web / other, chybí = vizitka), `plan` volitelný (jen vizitka), `label` (vlastní název, u webu/jiné povinný), `instanceId` (volitelná vazba). Zod: `subscriptionFormSchema` (superRefine) + `subscriptionFormPartialSchema` pro PATCH. API čistí pole nepatřící k druhu služby. Bez migrace.
- **`subscriptionLabel()`** (`lib/plans.ts`, + `SERVICE_LABELS`): „Digitální vizitka · Pro růst" / vlastní název. Použito v položkách faktur (cron i ruční „Z předplatného"), detailu, seznamu klientů, Moje vizitky, dashboardu.
- **Detail klienta:** `SubscriptionCard` = seznam předplatných (zrušená na konci, potlačená) + „Přidat"; formulář s volbou služby (tarif u vizitky / název u webu a jiné), vazba na vizitku/web, náhled „Na faktuře: …".
- **Faktura z předplatného:** `?sub=<subscriptionId>` (stará `sub=1` → první předplatné), faktura ukládá `subscriptionId`; v záložce Faktury tlačítko pro každé běžící neinterní předplatné. Dashboard „Blížící se fakturace" odkazuje na konkrétní předplatné a ukazuje jeho název.
- **Seznam klientů:** platící = aspoň jedno běžící neinterní; Paušál = součet měsíčních cen po slevě („2 služby · … Kč/měs").
- **Oprava (Moje vizitky):** bralo jen první předplatné (i zrušené/interní) a názvy tarifů basic/standard/premium → nyní součet běžících neinterních + `subscriptionLabel`.
- **Oprava (význam `priceMonthly`):** cron a faktura ho berou jako měsíční cenu (roční = 12×), ale MRR dělil roční 12 a formulář psal „Cena za rok". Sjednoceno na měsíční cenu všude (MRR, formulář s poznámkou „Fakturuje se ročně: 12 ×", náhled, přehled). Ostrá data: žádné roční předplatné (13 aktivních + 2 zrušená, vše měsíční), dopad nulový.
- Verze 1.8.0 → **1.9.0** (feat). Lint + build čisté. **Zbývá:** ověření v prohlížeči.

## 2026-09-29 — Fáze 34B: služby a zakázky

- **Nová kolekce `projects`** (jednorázové zakázky): schéma `lib/schemas/project.ts`, stavy `projectStatus` (Poptávka / Rozpracováno / Dodáno / Zrušeno), API `POST /api/projects` + `PATCH /api/projects/[id]` (sales jen své klienty, `lib/projects.ts`), `deliveredAt` se nastavuje/maže podle stavu, aktivita u klienta. Rules `projects` (read auth, write admin SDK). `data-model.md` doplněn.
- **Detail klienta:** záložka „Instance" → **„Služby"** = Vizitky a weby (`instances-tab`) + **Zakázky** (`components/clients/projects-section.tsx`: seznam, přidání/úprava v dialogu, rychlá změna stavu, termín s „po termínu", archivace s Vrátit zpět). Dlaždice „Služby" (počet + rozpracované zakázky).
- **Vizitkové akce jen pro vizitku:** „Formulář podkladů" jen když klient má vizitku, nebo zatím nemá žádnou službu (onboarding); „Předat vizitku" jen s card instancí a nabízí jen vizitky; řádek Advisor Slug jen u vizitky.
- **Vyfakturovat zakázku:** `/invoices/new?clientId&project=` předvyplní položku (název, cena); faktura ukládá `projectId`, zakázka dostane `invoiceId` (odkaz na fakturu v detailu). Smazání faktury `invoiceId` ze zakázky odstraní.
- **Archivace:** `projects` v `/api/archive`, kaskáda při archivaci klienta, trvalé smazání blokuje vyfakturovaná zakázka / klient se zakázkami; štítek v Nastavení → Archiv.
- **Seznam klientů:** sloupec „Instance" → **„Služby"** („Vizitka · Web · 2 zakázky (1 rozprac.)"), bez archivovaných instancí.
- **Zjištění:** `lib/attention.ts` (`getAttentionItems`) se nikde nepoužívá → úprava podkladů v něm (fáze podkladů) se na dashboardu neprojevila; dashboard počítá vlastní seznam. Zakázky na dashboard odloženy.
- Verze 1.7.0 → **1.8.0** (feat). Lint + build čisté. **Zbývá:** ověření v prohlížeči, `firebase deploy --only firestore` (rules pro `projects`; aplikace čte přes Admin SDK, takže nasazení nespěchá).

## 2026-09-29 — Fáze 34A: klient osoba / firma

- **Model:** `clients.kind` (`person` | `company`, chybí = osoba) + `contactName` (jen firma). Zod `clientKindSchema`, `data-model.md` doplněn. Bez migrace.
- **Formulář klienta:** přepínač Osoba / Firma; u firmy „Název firmy" + „Kontaktní osoba", e-mail/telefon = kontakt; neplatné pole se při uložení vyprázdní (osoba nemá kontakt, firma nemá značku).
- **Oslovení:** `greetingName()` + `contactPersonName()` v `lib/marketing/personalize.ts`. Zapojeno: marketing e-mail a předání vizitky (API i výchozí oslovení v dialogu), kampaně (příjemce z klientů), token formuláře podkladů (jméno = kontaktní osoba), e-mail s fakturou. Firma bez kontaktu → celý název.
- **Faktura:** náhled odběratele ve formuláři srovnán s PDF (`name`, značka jen pod ním).
- **Seznam klientů:** ikona firmy, sloupec „Značka / kontakt", filtr Osoby / Firmy (pamatuje se), hledání i podle kontaktní osoby. Detail: ikona budovy místo iniciál, „Firma · kontakt: …". Cmd+K hledá i podle kontaktu.
- Lead → klient zatím vždy osoba (volba typu při výhře leadu odložena).
- Verze 1.6.0 → **1.7.0** (feat). Lint + build čisté. **Zbývá:** ověření v prohlížeči.

## 2026-09-29 — Detail podkladů na vlastní stránce

- **Nová routa `/submissions/[id]`** (ID = token): `app/(app)/submissions/[id]/page.tsx` načte podklad přes Admin SDK, vazbu na klienta (token → e-mail fallback), jméno zpracovatele; sales vidí jen podklady svých klientů (jinak 404). Seznam už nepoužívá Sheet, řádek/karta vede na detail; záložka Nové/Zpracované se pamatuje (sessionStorage).
- **`components/submissions/submission-detail-client.tsx`** ve stylu detailu klienta: breadcrumbs + zpět, hero (fotka, stav, odesláno/zpracováno kým, chipy e-mail/telefon/doména/klient, akce Kopírovat pro AI + Označit zpracované). **Přehled vyplnění** (chybějící povinná a doporučená pole). Sekce jako karty s vysvětlivkou, k čemu slouží na vizitce; každé pole má popisek + nápovědu, prázdná pole jsou vidět („Nevyplněno" / „Chybí (povinné)"). O mně přes celou šířku s počtem znaků (doporučeno 500).
- **View model:** doplněna pole z webového kontraktu, která CRM ignorovalo: `services.pricing`, `appearance.colors/notes` (v datech zatím prázdné, zobrazí se jen vyplněné; jdou i do AI promptu), příznak `legacy`, popisky `MAIN_ACTION_HINTS` / `TONE_HINTS`. `data-model.md` doplněn.
- **Odkazy na detail:** e-mail o novém podkladu, in-app notifikace i položka dashboardu vedou na `/submissions/<token>`. **Oprava:** dashboard u v2 podkladů psal „undefined" místo jména (bral ploché `fullName`), nově přes `normalizeSubmission`.
- **Kopírovat pro AI:** po kliknutí se tlačítko na 2 s změní na „✓ Zkopírováno" (místo toastu).
- **Zpět vedle drobečků:** `Breadcrumbs` má `backHref` → kompaktní šipka (`BackButton compact`) v řádku drobečkové navigace. Přesunuto na všech 10 detailech s drobečky (klient, oslovení, faktura + nová/úprava, podklad, email marketing: kampaň, nová kampaň, šablona, seznam); samostatná šipka u titulku zrušena. Nastavení (bez drobečků) beze změny.
- Verze 1.5.0 → **1.6.0** (feat). Lint + build čisté. **Zbývá:** ověření v prohlížeči.

## 2026-09-29 — Hromadná archivace v tabulkách + klienti řazení podle platby

Větev `feature/progress` (odbočená z `feat/email-marketing`). Rozpracovaná fáze 33 odložena na lokální větev `wip/33-routovani-bez-modalu`.

- **API** (`app/api/archive/route.ts`): `archive` / `restore` nově přijímají `ids: string[]` (max 200) → `{ done, failed, cascaded }`. Zpracování sekvenčně (kaskáda klienta). Jednotlivé `id` zachovává původní chování (chyba = 400).
- **Sdílené:** `lib/hooks/use-row-selection.ts` (výběr jen z viditelných řádků), `components/bulk-archive-bar.tsx` (plovoucí lišta „Vybráno: N · Archivovat", inline potvrzení bez modálu, toast „Vrátit zpět" + `SelectAllCheckbox` / `RowCheckbox`), `Checkbox` umí `indeterminate` a má `type="button"`, `EntityCard` má slot `leading` pro zaškrtávátko na mobilu.
- **Multiselect zapojen** do tabulek s archivací: klienti, leady (tabulkový pohled), tickety, oslovení. Jen admin/member (sales nemá archivaci). Leady a tickety: klik na celý řádek otevře detail (`onRowClick`), aby klik na checkbox neotevíral sheet.
- **Klienti:** hromadná archivace **bez Undo** (kaskáda zruší předplatné a instance; obnova klienta je nevrací) — potvrzení s varováním.
- **Klienti — platící první:** `page.tsx` dotahuje `subscriptions` → `billing: paying | internal | none` (paying = nezrušené a ne `internal`). Přepínač **Platící (výchozí) / Neplatící / Všichni** (pamatuje se v sessionStorage), nový sloupec **Paušál** (tarif · cena/měs, „Interní"). Řazení: platící → interní → bez předplatného, uvnitř aktivní první.
- **Archiv v tabulkách:** klienti, leady, tickety i oslovení mají přepínač **Archiv** (`?archived=1`, jen admin/member) → tabulka archivovaných (nejnověji archivované první, sloupec „Archivováno"), hromadná lišta v režimu **Obnovit**. Server: `lib/archive-view.ts` (`isArchiveView`, `archivedQuery` = `where("deletedAt", "!=", null)`, bez složeného indexu). Komponenty `components/archive-toggle.tsx` (`ArchiveToggle`, `ArchiveNotice`). V archivu se skrývá vytváření/import/zabrání; řádky leadů, ticketů a oslovení se neotevírají (detail archivovaného oslovení vrací 404), klient se otevírá (detail má banner archivace). Oslovení v archivu bez stránkování. Trvalé mazání zůstává v Nastavení → Archiv.
- **Výběr přežije detail:** `useRowSelection(visibleIds, storageKey)` drží výběr v sessionStorage (`selection:<kolekce>[:archive]`), po návratu z detailu je výběr zpět.
- **Klikací plocha:** `RowCheckbox` / `SelectAllCheckbox` obalené `CheckboxHitArea` (min. 44×44 px, vyplní padding buňky, `data-no-row-nav`) — klik vedle zaškrtávátka přepne výběr, neotevře detail. Sloupec výběru `w-12`.
- Verze 1.4.1 → **1.5.0** (feat). Lint + build čisté. **Zbývá:** ověření v prohlížeči.

## 2026-09-22 — Ochrana proti omylnému odeslání (formulář podkladů, předání vizitky)

**Problém:** Tlačítka odesílající e-mail v detailu klienta šla omylem odeslat na jeden klik (zejména „Poslat znovu" u formuláře podkladů odeslalo hned, bez potvrzení) → náhodné duplicitní odeslání.

- **`card-form-button.tsx`:** odeslání (i „Poslat znovu") nově jen přes **potvrzovací modál** — klik na lištové tlačítko sám o sobě nic neodešle. U opětovného odeslání amber varování, že formulář už byl poslán. Rozlišené texty první odeslání vs. znovu.
- **Pojistka proti dvojkliku:** `inFlight` ref (ne jen `disabled` state, který se aktualizuje až při re-renderu) v `card-form-button.tsx`, `delivery-dialog.tsx` i `marketing-email-dialog.tsx` — druhý (i rychlý) klik na „Odeslat" se ignoruje, dokud request běží.
- `delivery-dialog.tsx` už byl za modálem + potvrzení opětovného předání; doplněna jen dvojklik-pojistka.
- Verze 1.4.0 → **1.4.1** (fix). Lint + build čisté.

## 2026-09-21 — Poslat email-marketingovou šablonu z detailu klienta (náhled vizitky ke schválení)

**Cíl:** V detailu klienta poslat vybranou `emailTemplates` šablonu jednomu klientovi s proměnným odkazem na náhled vizitky (Vercel preview) — primárně ke schválení hotové vizitky.

- **Personalizace** (`lib/marketing/personalize.ts`): přidán placeholder `{{odkaz}}` (`TemplateVars.odkaz?`, `personalizeTemplate`, `TEMPLATE_PLACEHOLDERS`, `SAMPLE_VARS`). V kampaních zůstává prázdný.
- **API** (`app/api/clients/[id]/route.ts`): nová akce `send_marketing_email` `{ templateId, odkaz, greeting }` — načte šablonu, personalizuje `{{jmeno}}`/`{{email}}`/`{{odkaz}}`, pošle **transakčně** (bez marketingové odhlašovací patičky, plain-text přes `htmlToText`), zapíše `previewEmails` + aktivitu. Sender blok sjednocen pro obě akce. Jen admin/member.
- **Nová kolekce `previewEmails`** — tracking náhledových e-mailů (viz `data-model.md`).
- **Webhook** (`app/api/webhooks/resend/route.ts`): `findEmailByResendId` hledá i v `previewEmails`; eventy loguje na klienta (otevřel náhled / kliknul / nedoručitelné, vč. false-bounce logiky).
- **UI:** `components/clients/marketing-email-dialog.tsx` — dialog „Poslat e-mail" (výběr šablony, odkaz předvyplněný z `instance.deployUrl`, náhled v sandbox `<iframe>`, validace URL a povinného odkazu když šablona `{{odkaz}}` používá). Zapojeno v `client-detail-client.tsx`; `page.tsx` dotahuje seznam šablon (jen non-sales).
- **Šablona:** `scripts/seed-preview-template.ts` — idempotentní seed „Vizitka k náhledu — ke schválení" do `emailTemplates` (pevné doc ID, `{{jmeno}}`/`{{odkaz}}`, SoloPixel branding). Spouští uživatel proti reálnému Firebase.
- Verze 1.3.0 → **1.4.0** (feat). Lint + build čisté. **Zbývá:** spustit seed skript + ověřit odeslání v prohlížeči.

## 2026-08-12 — ✅ Domény klienta + oprava cache/refreshe

**Oprava cache/refreshe (service worker):**
- `public/sw.js`: RSC/data-requesty Next.js (hlavička `RSC: 1` nebo `?_rsc=`) se nikdy necachují — spadaly do `stale-while-revalidate` a vracely stará data, takže `router.refresh()` i měkká navigace ukazovaly starý seznam a chtělo to ruční reload. VERSION bumpnuta na `spx-v2` (activate promaže staré cache).

**Domény klienta (nová kolekce `domains`, 1:N):**
- Schema `lib/schemas/domain.ts` (name, registrar, account, purchasedAt, renewalAt, autoRenew, note, renewalReminderSentAt); sekce v `data-model.md`, export v `schemas/index.ts`.
- API `app/api/domains/route.ts` (GET ?clientId, POST) + `[id]/route.ts` (PATCH/DELETE) — admin SDK, sales jen vlastní klienty, log aktivity, `revalidatePath`. Datum jako yyyy-mm-dd → UTC půlnoc.
- UI: `components/clients/domains-tab.tsx` (seznam, přidat/upravit/smazat, klikatelný odkaz na doménu, odznak stavu obnovení) + záložka „Domény" a klikatelné domény + amber upozornění na obnovení v hlavičce detailu (`client-detail-client.tsx`). Načtení domén v `klienti/[id]/page.tsx`.
- Připomínky: helper `lib/domain-renewal.ts`; dashboard widget „Blížící se obnovení domén" (do 30 dnů, bez auto-renew); cron `app/api/cron/domain-renewals` (throttle 7 dnů přes `renewalReminderSentAt`, notifikace adminům), registrace ve `vercel.json` (7:00).
- `firestore.rules` (match `domains`, read auth / write deny) + index `domains(clientId, createdAt desc)`. **Nutno nasadit:** `firebase deploy --only firestore`.
- `npm run lint` (0 errors) + `npm run build` čisté.

## 2026-08-10 — ✅ Trvalé mazání faktur (jen admin)

- `DELETE /api/invoices/[id]` (`requireRole admin`): smaže fakturu + navázané `invoiceEmails` a `commissions/{id}`(+`-reversal`) v batchi, zaloguje audit u klienta. Doplňuje dosavadní storno (které doklad zachovává).
- UI: tlačítko „Smazat" na detailu faktury (jen admin), potvrzovací dialog s opsáním čísla faktury (vzor jako trvalé mazání v archivu). Varování o mezeře v číselné řadě.
- Data-model (řádek o mazání) aktualizován. Lint + build čisté.

## 2026-08-10 — ✅ Fáze 32D — Odstranění Fakturoidu (fáze 32 hotová)

- Smazáno `lib/fakturoid.ts` + `app/api/invoices/[id]/fakturoid/route.ts`.
- `cron/billing`: odstraněna sekce 3 (sync stavu z ČSOB/Fakturoidu) + importy; zůstává generování z předplatných + overdue. Stav platby nově jen ručně.
- `send/route`, `invoice-actions`: očištěny komentáře/importy; detail faktury a `fakturace/[id]/page` bez `fakturoidNumber/fakturoidConfigured`.
- Datový model: z `invoices` odebrána pole `fakturoidId/Number/Status` + `pdfPath` (relikty ponechány jen v historických datech); PDF se generuje on-demand.
- `.env.example`: odebrány `FAKTUROID_*` (COMPANY_BANK_ACCOUNT ponechán jako fallback). Historické prompty 31/31e označeny jako neplatné v části o Fakturoidu.
- Ověřeno: žádná funkční reference na Fakturoid v kódu, lint + build čisté.
- **Zbývá manuálně:** odebrat `FAKTUROID_*` z `.env.local` a z Vercel env; po ověření naostro zrušit předplatné Fakturoidu (úspora ~4 000 Kč/rok).

## 2026-08-10 — 🔧 Fáze 32C — Export evidence faktur pro účetní

- **CSV export** `GET /api/invoices/export?from=&to=` (`requireRole admin/member`): faktury za období dle data vystavení; sloupce číslo, klient, IČO, VS, vystaveno, splatnost, úhrada, stav, částka. Oddělovač `;` + BOM (CZ Excel), escapování polí. Dotaz `where(issuedAt) + orderBy(issuedAt)` (bez composite indexu).
- **UI** `components/invoices/invoice-export-dialog.tsx` — dialog s presety (Tento měsíc / Tento rok / Vše) + ruční od–do; tlačítko „Export" v hlavičce přehledu fakturace.
- Ověřeno nad reálnými daty (join klienta+IČO, VS, stavy, data). CRM = jediná evidence. Lint + build čisté. Zbývá D (odstranění Fakturoidu).

## 2026-08-10 — 🔧 Fáze 32B — Vlastní PDF faktury + QR platba

- **PDF generátor** `lib/pdf/invoice-pdf.tsx` (`@react-pdf/renderer`): hlavička dodavatel/odběratel, položky se slevou, součet, platební údaje, poznámka, patička, „Nejsem plátce DPH". Font Roboto (`assets/fonts/*.ttf`) vložen jako Type0/FontFile2 → funguje česká diakritika (standardní PDF Helvetica ne).
- **QR platba (SPAYD)** `lib/spayd.ts`: `buildSpayd` + `accountToIban` (dopočet CZ IBAN z čísla účtu; ověřeno na `19-2000145399/0800` → `CZ65…`). QR jako PNG vložené do PDF.
- **Endpoint** `GET /api/invoices/[id]/pdf` — `application/pdf` inline, vyžaduje `settings/company`.
- **E-mail** `send/route.ts`: příloha PDF z vlastního generátoru (místo Fakturoidu), platební údaje ze `settings/company` (fallback env). QR jen v PDF (Gmail blokuje data-URI v těle).
- **UI** detail faktury: tlačítko „Stáhnout PDF", odebrána sekce „Do Fakturoidu".
- **Branding SPX (decentní):** pixel logo SoloPixel (Svg/Rect, mint čtverec) v hlavičce, teal akcent linka, teal labely sekcí, souhrn „Celkem k úhradě" v mint tintu, mint patička. Paleta dle solopixel.cz (teal #0d9488 / mint #5eead4 / slate). Font beze změny (Roboto). Oprava hlavičky (překryv čísla) a centrování souhrnu; logo bez wordmarku dle přání zadavatele.
- **Číselná řada CRM:** nový formát `RRRR-NNNN` s vlastním blokem od 7001 (`lib/invoice-number.ts`, `INVOICE_NUMBER_BLOCK_START=7000`) — CRM není jediný zdroj fakturace, řada musí být odlišná. VS = číslo bez pomlčky (`20267001`). Čítač `counters/invoices` resetnut na `{2026, seq:0}` skriptem `scripts/reset-invoice-counter.ts` → první faktura = `2026-7001` (ověřeno bez kolize: existující 2026-001/002/003/900).
- **Ověřeno trackování e-mailů faktur** (fáze 31A stále platí): send zapíše `invoiceEmails` (resendId), webhook párování + only-upgrade, `opened`→aktivita+notifikace, `clicked`/`bounced`→aktivita; přehled i detail zobrazují badge stavu.
- `next.config.ts`: `serverExternalPackages: ["@react-pdf/renderer"]` + `outputFileTracingIncludes` pro fonty. Nové deps: `@react-pdf/renderer`, `qrcode`.
- Ověřeno: PDF 23 KB, `%PDF-`, 2× Type0 font + FontFile2 + QR image. Lint + build čisté. Zbývá C (export), D (odstranění Fakturoidu).

## 2026-08-10 — 🔧 Fáze 32A — Fakturační údaje (klient + dodavatel)

- Rozhodnutí (zadavatel): fakturaci řídit plně z CRM, zrušit Fakturoid (úspora ~4 000 Kč/rok). Stav platby ručně, CRM = jediná evidence (+ export pro účetní), QR platba ano. Plán: `spec/prompts/32-fakturace-bez-fakturoidu.md`.
- **Klient rozšířen** o fakturační adresu (`billingStreet`, `billingZip`, `billingCity`) — schéma, formulář, detail, API (přes `clientFormSchema` automaticky), `page.tsx` whitelist, data-model.
- **Dodavatelské údaje** `settings/company` — schéma `lib/schemas/company.ts`, `GET/PUT /api/settings/company` (PUT jen admin), stránka `/nastaveni/fakturacni-udaje` + `components/settings/company-form.tsx`, dlaždice v rozcestníku. Nahradí env `COMPANY_BANK_ACCOUNT`.
- Data-model: přidán `settings/company`, doplněny fakturační pole klienta.
- `npm run lint` + `npm run build` čisté. Zbývá: B (PDF+QR), C (export), D (odstranění Fakturoidu).

## 2026-08-09 — ✅ Fakturace Fáze C+D — Fakturoid integrace + fakturační cron

Dokončení fakturace: napojení na Fakturoid (účetní pravda + PDF + stav platby z ČSOB) a automatizace přes Vercel Cron. Fakturoid API tvary ověřeny proti oficiální dokumentaci (OAuth client_credentials, subjects s custom_id, invoices s lines/due, download.pdf).

**Fáze C — Fakturoid (manuální, spící dokud není nakonfigurováno):**
- `lib/fakturoid.ts` — OAuth 2.0 client credentials (token cache 2 h), `findOrCreateSubject` (dedup přes `custom_id`=clientId), `createInvoice`, `getInvoice` (stav+paid_on), `downloadInvoicePdf` (retry na 204). `isFakturoidConfigured()` gate.
- `POST /api/invoices/[id]/fakturoid` — ruční push: vytvoří odběratele + fakturu, uloží `fakturoidId/Number/Status` na fakturu a `fakturoidSubjectId` na klienta. Idempotentní. Vytváření reálného dokladu = záměrně manuální (tlačítko), ne auto.
- Send route: pokud má faktura `fakturoidId`, přiloží PDF z Fakturoidu (rozšířen `sendTransactionalEmail` o `attachments`).
- UI detailu: tlačítko „Do Fakturoidu" / badge s číslem.

**Fáze D — Vercel Cron (`vercel.json`, denně 06:00 UTC, chráněno `CRON_SECRET`):**
- `GET /api/cron/billing`: (1) generuje faktury z předplatných s `nextInvoiceAt <= now` (roční = 12× měsíční, sleva `discountPercent`), posune `nextInvoiceAt`; (2) materializuje `overdue` u faktur po splatnosti + notifikace adminům; (3) syncuje stav zaplacení z Fakturoidu → `markInvoicePaid` → provize.
- Refaktor: sdílené `lib/invoice-number.ts` (číslo faktury) a `lib/invoice-actions.ts` (`markInvoicePaid` + `createCommissionIfNeeded`, přesunuto z `[id]/route.ts`) — používá route i cron.
- Lint (0 errors), build, typecheck čisté. Nové routy v buildu.

**Manuální kroky (uživatel):** Fakturoid API klíč (slug + client_id/secret) do Vercel env; `CRON_SECRET`; `firebase deploy` netřeba (žádné nové indexy — reuse status+dueAt). Fáze C ověřit naostro testovací fakturou. Pozn.: první běh cronu označí všechny stávající faktury po splatnosti jako overdue (dávka notifikací).

## 2026-08-09 — ✅ Fakturace Fáze B — detail faktury + položky + koncept

Bohatší faktura a stránka detailu (příprava dat i pro Fakturoid ve fázi C).

- `lib/schemas/invoice.ts` rozšířeno: `items[]` (popis/množství/cena), `variableSymbol`, `subscriptionId?`, `note?`, `sentAt?`; helper `invoiceItemsTotal`. `invoiceFormSchema` přepsán na řádkové položky + `asDraft`.
- `components/invoices/invoice-form-dialog.tsx` — sdílený formulář (create i edit) s dynamickými položkami (`useFieldArray`), živý součet, VS, poznámka, „Uložit koncept"/„Vystavit".
- `POST /api/invoices` — amount = součet položek, VS (zadaný nebo z čísla faktury), status draft/sent, ukládá items/note.
- `PATCH /api/invoices/[id]` — nová akce `update` (jen pro koncept): přepočet amount, úprava položek/VS/splatnosti/poznámky.
- `app/(app)/fakturace/[id]/page.tsx` + `invoice-detail-client.tsx` — detail: hlavička se stavem, meta dlaždice (částka/vystaveno/splatnost/VS), tabulka položek, poznámka, historie odeslaných e-mailů (badge), timeline aktivity; akce Odeslat/Zaplaceno/Stornovat + Upravit (koncept). Aktivita čtena přes existující index (entityType+entityId+createdAt).
- Seznam faktur: „Nová faktura" přes sdílený dialog, čísla faktur proklikem na detail.
- Lint (0 errors; benigní react-compiler warning u RHF `watch`), build, typecheck čisté.
- **Zbývá C** (Fakturoid API: PDF + stav platby z ČSOB → provize) a **D** (Vercel Cron).

## 2026-08-09 — 🔨 Fakturace: plán rozšíření + Fáze A (odeslání e-mailem + tracking)

Zadavatel chce vystavovat/odesílat faktury klientům s trackingem doručení/otevření a vidět stav zaplacení (ČSOB). Zmapován současný stav (fakturace je minimální, e-mailová infra plně hotová, žádné PDF/banka/cron).

- **Architektonické rozhodnutí** (potvrzeno): Fakturoid = účetní pravda + PDF + zdroj stavu platby (využije existující ČSOB↔Fakturoid link); přímé ČSOB PSD2 API zavrženo (licencovaný TPP/certifikát). E-mail posílá CRM přes Resend kvůli trackingu. Zadavatel neplátce DPH.
- **Plán** sepsán do [`spec/prompts/31-fakturace-rozsireni.md`](../prompts/31-fakturace-rozsireni.md) — sub-fáze A (odeslání+tracking), B (detail+položky+VS), C (Fakturoid API+stav platby→provize), D (Vercel Cron: opakované faktury, overdue, upomínky). Index + data-model (`invoiceEmails`) aktualizovány.

**Fáze A — hotovo:**
- `lib/schemas/invoice-email.ts` — kolekce `invoiceEmails` (zrcadlí `deliveryEmails`).
- `POST /api/invoices/[id]/send` — Resend odeslání (odesílatel = přihlášený uživatel), zápis `invoiceEmails{status:sent}`, `logActivity(entityType:invoice)`, draft→sent. Guardy: klient bez e-mailu / stornovaná faktura → 400. Opakované odeslání povolené. Bankovní účet z volitelného env `COMPANY_BANK_ACCOUNT`, VS odvozen z čísla faktury (plná definice ve fázi B).
- `webhooks/resend` — přidán `invoiceEmails` do `findEmailByResendId` + větev logování na fakturu; `opened` → notifikace adminům „Klient otevřel fakturu".
- UI `fakturace`: tlačítko „Odeslat"/„Odeslat znovu" (stavy mimo paid/cancelled), sloupec/badge stavu e-mailu (recyklace `outreachEmailStatus` + `StatusBadge`). Stránka načítá poslední e-mail stav per faktura.
- `firestore.rules`: `invoiceEmails` (read isAuth, write admin SDK).
- Lint + build + typecheck čisté. Ověření v provozu (reálná faktura + webhook) po nasazení.
- **Pozn.**: e-mail zatím bez PDF (přijde s Fakturoidem, fáze C); nasadit rules (`firebase deploy --only firestore`).

## 2026-08-09 — ✅ Notifikační systém (in-app zvonek + Web Push na iPhone)

Zadavatel chtěl v CRM notifikace na události (poptávka z webu, otevřený/vyplněný podklad) — a pokud možno i popup na iPhone přes PWA. Postaveno obojí naráz; příjemci = admini (malý tým, centrální dohled).

- **In-app notifikace**: nová kolekce `notifications/{id}` (`recipientUid, type, title, body, href, entityType, entityId, readAt, createdAt`). Zvonek v topbaru (`components/notifications/notification-bell.tsx`) — **první nasazení `onSnapshot`** v appce přes existující nepoužitý `lib/hooks/use-collection.ts`. Badge s počtem nepřečtených, dropdown seznam, klik = `readAt` + navigace, sonner toast při příchodu nové.
- **Web Push (VAPID, bez FCM)**: `lib/push.ts` `sendPushToUsers()` (zaniklé odběry 404/410 maže), přidán `push` + `notificationclick` handler do `public/sw.js`. Odběry v `users/{uid}/pushSubscriptions/{hash(endpoint)}`. Přepínač `/nastaveni/notifikace` (`push-toggle.tsx`) — sám si zaregistruje SW, iOS nápověda (nutná PWA na ploše).
- **Server fan-out**: `lib/notifications.ts` `notify()` — najde aktivní adminy, batch zapíše in-app záznam + pošle push. Nikdy neshodí hlavní operaci (chyby jen loguje).
- **Zapojené event body**: web lead intake (`leads/intake`), vyplněné podklady (`submissions/notify`), otevřený e-mail s formulářem podkladů (`webhooks/resend`).
- **API**: `POST /api/push/subscribe|unsubscribe` (admin SDK, `requireAuth`).
- **Firestore**: rules pro `notifications` (čtu jen svoje, update jen `readAt`) + `pushSubscriptions` (jen admin SDK); composite index `recipientUid + createdAt`.
- **Závislost**: přidán `web-push` (+ `@types/web-push`). VAPID klíče v env (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
- Lint + build + typecheck čisté. Commit `af73585` na `devel`. Ověřeno v provozu zadavatelem (intake → notifikace fungují).
- **Deploy pozn.**: nutné nasadit `firebase deploy --only firestore` (rules + index) a nastavit VAPID env na Vercelu (Production). iOS push jen z PWA přidané na plochu, iOS 16.4+.

## 2026-08-09 — ✅ Fix: dashboard přetékal na mobilu (recharts)

Uživatel hlásil, že dashboard je širší než displej. Příčina: `MiniBarChart` (recharts `ResponsiveContainer`) — na reálném mobilu při prvotním renderu (viewport se ustaluje) zafixuje širší SVG a roztáhne grid buňku KPI přes šířku viewportu. `main` má `overflow-y-auto`, což dle CSS spec dopočítá `overflow-x: auto` → vodorovný scroll. V headless Chromiu s pevným viewportem se neprojevilo (proto těžká reprodukce).

- `MiniBarChart`: ResponsiveContainer obalen `div.w-full.min-w-0`, `width="99%"` (recharts doporučený trik proti overflow), aby nikdy neroztáhl rodiče.
- `dashboard-client.tsx`: karta s grafem `min-w-0` (grid buňka se smrskne pod obsah).
- `app/(app)/layout.tsx`: `main` → `overflow-x-hidden overflow-y-auto` jako pojistka — stránka nikdy nescrolluje vodorovně (tabulky mají vlastní `overflow-x-auto` wrappery, takže nic přístupného se neoře).
- Jediný recharts v celé appce je tento graf (ověřeno grepem).
- Ověřeno: scénář „načíst na 980px → zúžit na 390px" (přesně to, co recharts na mobilu láme) — `main.scrollWidth == clientWidth`, graf se vejde do karty (není oříznutý). Lint + build čisté (51/51).

## 2026-08-09 — ✅ Responzivní dashboard + revize widgetů

Dashboard nebyl použitelný na mobilu (hlavně karta „Pipeline" = 6 holých čísel bez popisků, spoléhala na hover tooltip). Předěláno mobile-first po domluvě se zadavatelem.

- **Nové pořadí (mobile-first)**: Rychlé akce → Vyžaduje akci (feed, priorita) → akční upozornění → finanční KPI → detail. Feed je teď první, čísla až pak.
- **Rychlé akce** (nové): řádek tlačítek +Lead / +Klient / +Ticket / +Úkol v `PageHeader` action slotu (odkazy na sekce).
- **Faktury po splatnosti** (nové, admin/member): zvýrazněná destruktivní karta s částkou + počtem, odkaz na /fakturace. Data z `invoicesSnap` (status `overdue`) v `app/(app)/page.tsx`.
- **Dnešní follow-upy** (nové): prospekti s `nextFollowUpAt ≤ dnes` (follow-up má jen prospect schema, ne lead), po termínu zvýrazněné. Sales vidí jen vlastní.
- **Pipeline** oprava: místo 6 nepopsaných čísel funnel s popisky fází + bary + počty (`PIPELINE_STAGES`, škálováno na max).
- **Finanční KPI**: `grid-cols-2 md:grid-cols-4`, mini graf 12 měs. přes celou šířku (`col-span-2/4`) — už není osamocený a zmáčklý.
- **Oslovování zjednodušeno** (dle zadavatele): odebrány widgety „Oslovení tento týden", „Oslovování celkem" a tabulka „Oslovování po obchodnících" (je i na stránce Oslovení). Ponechán jen EngagementCard (otevření + kliknutí na demo). V `page.tsx` odstraněn `outreachEmails` dotaz + výpočty `prospectStats`/`prospectOwnerStats`/`outreachWeekStats`.
- Ověřeno: lint (0 errors) + build čisté (51/51); vizuálně 390px/1280px light+dark přes agent-browser (feed, upozornění, KPI, pipeline funnel, onboarding, aktivita, engagement).

## 2026-08-09 — ✅ Mobile-first administrace + brand theme solopixel.cz

Cíl: CRM plnohodnotně použitelné na mobilu (50/50 s desktopem) + vizuální sladění s webem solopixel.cz.

- **Brand theme** (`app/globals.css`, `app/layout.tsx`, `components/ui/button.tsx`): neutrály přepnuty z čisté šedi na slate; light mode teal-600 primary; dark mode = podpis webu — navy `#0b1220` pozadí, slate-900 karty, mint teal-300 `#5eead4` primary, sidebar tmavší navy s mint akcentem. Font Saira (latin-ext) na nadpisy (`--font-heading`, base rule h1–h3) a logo. Tlačítka pill (`rounded-full`) s jemným teal glow na hover u primary. Radius 0.5→0.625rem.
- **Sdílený mobilní vzor** (`components/entity-card.tsx`, nový): `EntityCardList`/`EntityCard`/`EntityCardEmpty` — desktop tabulka (`hidden md:block`) → mobil karty (`md:hidden`). Klikatelnost stretched-linkem přes titulek, vnitřní akce (tlačítka) s třídou `relative` zůstávají klikatelné. `grid-cols-1` + `min-w-0` proti overflow dlouhých titulků.
- **Aplikováno na**: klienti, oslovení (vč. tlačítka Zabrat na kartě), leady-tabulka, fakturace (vč. akcí Zaplaceno/Stornovat), tickety, podklady, provize (vč. checkboxu výběru k vyplacení), moje-vizitky (2 tabulky). Úkoly a aktivita už kartové byly — jen dorovnání. Filtry: `flex-wrap` + search `flex-1`; headery `text-2xl` + `flex-wrap`; layout `p-4 md:p-6`; stat gridy `grid-cols-2` na mobilu.
- **Kanban na mobilu** (`kanban-board/column.tsx`): sloupce `w-[80vw]` se `snap-x snap-mandatory` swipe; drag na dotyk až po podržení 250 ms (`TouchSensor`), myš beze změny (`MouseSensor` 5px) — swipe se nehádá s přetahováním.
- **Oprava Base UI Selectů**: filtry zobrazovaly raw hodnotu (`all`) místo labelu — doplněn `items` prop (klienti, fakturace, tickety, oslovení, provize, aktivita, leady).
- **Admin tabulky** (nastavení/uživatelé, detail klienta instance+faktury, dashboard obchodníci): ponechány jako tabulky s `overflow-x-auto` na mobilu.
- Dočasná routa `app/dev-preview/` (mock data, v produkci 404) pro vizuální kontrolu bez přihlášení — smazat před commitem.
- **Design polish (Apple × SoloPixel, bez glass efektů)**: Tabs přestavěny na iOS segmented control (`components/ui/tabs.tsx` — pill kontejner, aktivní segment bg-card + stín, na mobilu plná šířka a h-10; `line` varianta beze změny). Nový `components/filter-bar.tsx` — jednotný řádek filtrů s pill inputy/selecty (přes `data-slot` selektory), na mobilu h-9; nasazen na klienti, oslovení, leady, tickety, provize, aktivitu, fakturaci. Úkoly: filtr Moje/Všechny převeden z tlačítek na segmented control. `EntityCard`: rounded-2xl, p-4, `active:scale-[0.98]` press feedback, vzdušnější mezery; empty state py-10. `Card` (ui) rounded-xl→2xl. Kanban: sloupce rounded-2xl, počet leadů jako pill chip, karty rounded-xl. Řádky úkolů/aktivity/dashboard feedu: rounded-xl + bg-card + shadow-xs. Layout mobil `px-4 py-5`.
- **Oprava tabů na mobilu**: segmented control s mnoha položkami (detail klienta 6, šablony 4) přetékal a `justify-center` ořezával první položku — na mobilu nyní `justify-start` + horizontální scroll uvnitř pill kontejneru se skrytým scrollbarem.
- **Redesign detailu klienta** (`client-detail-client.tsx`): nová hero karta — avatar s iniciálami (teal tint), jméno + status badge, firma, klikatelné kontaktní chipy (`mailto:` / `tel:` / web vizitky) a řada akcí (Upravit / Podklady / Předat vizitku / Archivovat). Pod hero přehledové dlaždice 2×2 (Instance / Faktury s alertem po splatnosti / Úkoly / Tickety) s počty — tapnutí přepne na záložku (Tabs převedeny na controlled). Karty přehledu rounded-2xl + bg-card + shadow (i `SubscriptionCard`), poznámky přes celou šířku, tickety s českými popisky priority/stavu, řádky úkolů/ticketů rounded-xl. Select obchodního vlastníka: doplněn `items` (zobrazoval raw uid).
- **Brand ikony + PWA**: pixel symbol z loga solopixel.cz (3×3 mřížka, prázdný střed, mint pravý horní roh) jako sdílená komponenta `components/pixel-logo.tsx` (currentColor → funguje light/dark, prop `spin` pro rotaci). Favicon `app/icon.svg` — tmavá verze (navy #0b1121 + mint). PNG ikony generuje `scripts/generate-icons.mjs` (čistý Node + zlib, bez závislostí) → `public/icons/` (192/512/apple-180, navy pozadí + bílý pixel). PWA: `app/manifest.ts` (standalone, theme/background #0b1220), service worker `public/sw.js` (cache-first pro `_next/static` + ikony/fonty, network-first pro navigace s offline fallbackem, stale-while-revalidate pro zbytek, /api se necachuje), registrace `components/sw-register.tsx` jen v produkci. Root layout: `appleWebApp` metadata, apple-touch-icon, `viewport.themeColor` light/dark. Logo v sidebaru + mobilním menu: pixel (bez textu SoloPixel) + „SPX Core". Init obrazovka `app/(app)/loading.tsx`: rotující pixel.
- Pozn. pro příště: nespouštět `npm run build` souběžně s běžícím `next dev` — sdílejí `.next` a rozbije se turbopack cache (nutný restart s `rm -rf .next`).
- Ověřeno: lint (0 errors) + build čisté (52/52 stránek vč. /icon.svg a /manifest.webmanifest); vizuálně light/dark, 390px/1280px přes agent-browser (login, klienti + filtr, oslovení, fakturace, tickety, kanban, segmented taby, detail klienta, logo + spinner).
- TODO: reálný dotyk na zařízení (kanban swipe + hold-drag), případně karty místo overflow tabulek v detailu klienta.

## 2026-08-05 — ✅ Fáze 30 – Podklady v2 (nová struktura formuláře)

Companion k přestavbě webového formuláře (`spx-web`), který nově zapisuje vnořený payload `schemaVersion: 2`. Implementováno §1–§4 (§5 admin detail/copy-MD odloženo na potvrzení zadavatele).

- **View model** (`lib/submission-view-model.ts`, nový): `normalizeSubmission(raw)` sjednotí nový (v2, vnořené sekce) i starý plochý (legacy) tvar do jednoho `SubmissionView`, který konzumuje detail i AI prompt. Legacy pole bez v2 domova (LinkedIn/web/WhatsApp/reference → custom sítě, ostatní → `notes`), ať se nic neztratí. Popisky kódů (`MAIN_ACTION_LABELS`/`TONE_LABELS`/`ADDRESS_LABELS`, `label()`) + `domainLabel(hasDomain)`.
- **Čtení** (`app/api/submissions/route.ts`): místo ručního plochého mapování volá `normalizeSubmission`; e-mailový fallback token→klient čte z view modelu (funguje i pro v2, kde je e-mail v `basic.email`).
- **Schéma** (`lib/schemas/card-submission.ts`): `cardSubmissionSchema` přepsáno na v2 (vnořené sekce, enums); přidáno `legacyCardSubmissionSchema`. Data-model zdokumentován.
- **Detail** (`components/submissions/submissions-page-client.tsx`): nové sekce Kontakt / Sociální sítě / Co dělá / O mně / Pixela; kódy lidsky; custom sítě název→odkaz; `TextBlock` pro víceřádkové texty; prázdné sekce se skryjí.
- **AI Markdown** (`lib/submission-prompt.ts`): nové sekce, **bez IČO**, kódy čitelné, víceřádkové zachovány.
- **Změny formuláře v průběhu** (dle zadavatele): odebrán **Ceník** a celá sekce **Vzhled a poznámky**; **doména** je ano/ne otázka → web ukládá `basic.hasDomain: 'ano'|'ne'` (vlastní vs přání), CRM to odlišuje v detailu i AI MD. `legacy notes` zůstávají jen jako nosič doplňků starých záznamů (sekce „Poznámky").
- **Firestore rules** (`firestore.rules`): `card-submissions` create validuje v2 tvar (`schemaVersion==2`, identita v `basic`); `card-tokens` update povoluje jen `usedAt` (dřív `submitted/submittedAt`, což neodpovídalo webu). Nasadit `firebase deploy --only firestore`.
- **Ověření v prohlížeči**: oba write flow (create v2 + `usedAt` update) potvrzeny přímo proti live Firestore (200 OK). „Missing or insufficient permissions" při testu byl spotřebovaný token (submission dokument už existoval → `setDoc` jako `update` → správně blokováno), ne bug. Zbývá zelený end-to-end na čerstvém tokenu.
- `npm run lint` čistý (jen 2 předexistující TanStack warnings), `npm run build` čistý. Logika `normalize`/`buildSubmissionPrompt` ověřena na v2 i legacy vzorku (`tsx`).

## 2026-06-15 — Dashboard: otevření a kliknutí (denní rozpad)

- **Server** (`app/(app)/page.tsx`): nový dotaz na `activity` (createdAt ≥ dnes−8 dní). Události „Otevřel e-mail" a „Kliknul na demo ✨" rozbucketovány po dnech v zóně Europe/Prague (Intl `en-CA` pro day-key, ukotveno na pražské poledne kvůli DST). Sales vidí jen vlastní (actorUid = senderUid). Předáno `engagementDaily` (7 dní, nejstarší→nejnovější) + `engagementToday`.
- **UI** (`components/dashboard/engagement-card.tsx`): nová karta — velká čísla „dnes otevřelo / kliklo" + rozpad posledních 7 dní s mini bary (otevřelo modře, kliklo jantarově) a legendou. Zapojeno do pravého sloupce `dashboard-client.tsx` nad „Oslovení tento týden".
- Zdroj je activity log (přesné časy, logováno 1× na e-mail při první události) — narozdíl od `outreachEmails.status`, který drží jen nejzazší stav.
- Pozn.: React Compiler hlídá impure `new Date()` v argumentu `Promise.all` → cutoff hoistnut do constu `engagementSince` před voláním.
- `npm run lint` čistý (jen 2 předexistující TanStack warnings), `tsc --noEmit` čistý.

## 2026-06-15 — Follow-up e-mail (druhé oslovení prospektů)

- **Šablona** (`lib/email-templates/followup.ts`): `renderFollowupEmail({jmeno, odkaz})` v jednotném SoloPixel designu + `DEFAULT_FOLLOWUP_SUBJECT`. Kratší než oslovení, jiný úhel pro kontakty, které první e-mail otevřely, ale neklikly — nižší bariéra, „vizitka ≠ web", jedno CTA (otevřít na mobilu).
- **API akce** (`app/api/prospects/[id]/route.ts`): nová akce `send_followup_email`. Gate: prospekt má e-mail + existuje předchozí oslovení v `outreachEmails` + min. 3denní odstup od posledního e-mailu. Ukládá do `outreachEmails` s `template: 'followup'` (sdílený webhook tracking), loguje aktivitu, posouvá `nextFollowUpAt` o +3 prac. dny.
- **Šablona v CRM** (`app/api/templates/followup-email/route.ts` + záložka „Follow-up" v `nastaveni/sablony/page.tsx`): předmět editovatelný adminem, GET/PUT/POST (test e-mail) jako u oslovení.
- **UI** (`components/prospects/prospect-detail-sheet.tsx`): tlačítko „Odeslat follow-up" + dialog s náhledem předmětu a e-mailu.
- **Schema** (`lib/schemas/outreach-email.ts`): přidáno optional `template: 'outreach' | 'followup'`.
- **Data-model** (`spec/context/data-model.md`): zdokumentováno pole `template`, akce a `templates/followup-email`.
- `npm run lint` čistý (jen 2 předexistující TanStack warnings), `tsc --noEmit` čistý. `next build` nešel dokončit kvůli omezení mountu (EPERM unlink v `.next` při finalizaci) — kompilace ale proběhla (BUILD_ID + manifesty vygenerovány). Doporučeno ověřit `npm run build` lokálně.

## 2026-06-15 — Podklady: doplnění nových polí formuláře

- **Zod schéma** (`lib/schemas/card-submission.ts`): přidáno 9 optional polí — `companyName`, `whatsapp`, `motto`, `instagram`, `linkedin`, `facebook`, `website`, `referenceUrl`, `wantsCareerTab`.
- **API route** (`app/api/submissions/route.ts`): explicitní mapování všech nových polí v `submissionsSnap.docs.map`.
- **Detail podkladu** (`submissions-page-client.tsx`): rozšířen `Submission` interface, Společnost + WhatsApp do Kontakt, Motto do Profil, Zájem o Spolupráci do Profese, nová sekce „Sociální sítě a reference" (Instagram, LinkedIn, Facebook, Web, Reference).
- **AI prompt** (`lib/submission-prompt.ts`): rozšířen `SubmissionData` interface + `buildSubmissionPrompt` — Společnost + WhatsApp v Kontakt, Motto v Profil, nová sekce Sociální sítě a reference se zájmem o Spolupráci.
- `npm run lint` + `npm run build` čisté.

## 2026-06-15 — ✅ Fáze 29 – Kopírovat podklad pro AI

- **Helper `buildSubmissionPrompt`** (`lib/submission-prompt.ts`): sestaví Markdown prompt s úvodní instrukcí + datovými sekcemi (Kontakt, Profese, Profil, Vizitka). Vynechává IČO (`companyId`) a prázdná pole. Pole (arrays) spojená čárkou, `reasons` středníkem, `bio` víceřádkové.
- **Tlačítko „Kopírovat pro AI"** v detail Sheetu (`submissions-page-client.tsx`): umístěno pod hlavičku (jméno + badge), nad první Separator. `navigator.clipboard.writeText` + toast success/error. Ošetřen nezabezpečený kontext.
- `npm run lint` + `npm run build` čisté.

## 2026-06-15 — ✅ Fáze 28 – Nastavení: přestavba šablon (UI)

- **E-mailové šablony (`/nastaveni/sablony`):** odstraněn onboarding i provize. Šablony oslovení a předání vizitky přepínané záložkami (shadcn `Tabs`). Náhled e-mailu se otevírá v modalu (`Dialog max-w-3xl`) místo stálého 600px iframe — stránka je krátká.
- **Sdílená komponenta `EmailTemplateEditor`** (`components/settings/email-template-editor.tsx`): props `apiPath`, `renderEmail`, `defaultSubject`, `placeholderHint`, `sampleVars`, `label`. Obě záložky ji instancují — žádná duplicita.
- **Onboarding šablona → `/nastaveni/onboarding`:** přesunuta celá sekce (editor kroků, add/remove/update, načítání+ukládání přes `/api/templates/onboarding`) na vlastní admin podstránku.
- **Výchozí sazba provize → `/provize`:** přesunuta do admin-only karty nahoře na stránce provizí. Server component předává `isAdmin` + `defaultRate` klient komponentě; member/sales kartu nevidí.
- **Rozcestník (`/nastaveni`):** dlaždice „Šablony" přejmenována na „E-mailové šablony" s novým popisem. Nová dlaždice „Onboarding" → `/nastaveni/onboarding` (admin). Popis provizí rozšířen o zmínku výchozí sazby.
- `npm run lint` + `npm run build` čisté.

## 2026-06-15 — ✅ Fáze 27 – Předání hotové vizitky klientovi z CRM

- **Datový model:** nová kolekce `deliveryEmails` (zrcadlo `outreachEmails` pro předání vizitky). Sdílený enum `lib/schemas/email-status.ts` — `outreach-email.ts` re-exportuje pro zpětnou kompatibilitu.
- **Sender:** `sendOutreachEmail` zobecněn na `sendTransactionalEmail` v `lib/email.ts`; starý název zachován jako alias.
- **API endpoint:** `POST /api/clients/[id]` s `action: "send_card"` — vyřeší instanci (jedinou auto, víc → vyžaduje výběr), renderuje delivery šablonu, odešle přes Resend, zapíše `deliveryEmails`, loguje aktivitu. Volitelný checkbox přepne instanci na `live`.
- **Webhook:** `app/api/webhooks/resend/route.ts` hledá `resendId` v `outreachEmails` i `deliveryEmails` přes `findEmailByResendId()`. Delivery eventy logují aktivitu na klienta (otevřel / kliknul / nedoručitelné).
- **Template API:** `app/api/templates/delivery-email/route.ts` — GET/PUT subject, POST test e-mail (zrcadlo outreach).
- **UI – DeliveryDialog:** komponenta s oslovením (5. pád), výběrem instance (pokud víc), checkboxem „live", náhledem e-mailu, potvrzením při opětovném odeslání.
- **UI – Client detail:** tlačítko „Předat vizitku" v hlavičce; aktivní jen s e-mailem + instancí.
- **UI – Nastavení → Šablony:** nová sekce „Šablona předání vizitky" — předmět, náhled, testovací e-mail.
- **Firestore:** rules pro `deliveryEmails` (read auth, write false), composite index `clientId + sentAt desc`.
- **Data model:** `spec/context/data-model.md` aktualizován o `deliveryEmails` a `templates/delivery-email`.
- `npm run lint` + `npm run build` čisté.

## 2026-06-14 — ✅ Fáze 26 – Auto-refresh seznamů po akcích

- **Prospect detail sheet:** po „Zapsat kontakt" a „Odeslat oslovení" se activity log v sheetu okamžitě refetchne (`refreshActivities()`) + `router.refresh()` obnoví podkladový seznam. Sheet zůstává otevřený — záznam se ukáže bez zavření/otevření.
- **Úkoly:** optimistické toggle stavu (checkbox „hotovo") — okamžitá odezva přes `optimisticOverrides`, revert při chybě, `router.refresh()` po úspěchu.
- **Audit existujícího stavu:** většina mutací už volá `router.refresh()` (přímo nebo přes parent `onUpdate`/`onSuccess`). Nastavení/uživatelé používají lokální `fetchUsers()` — konzistentní pro client-managed page. Nastavení/šablony řídí stav lokálně — refresh nepotřeba.
- `npm run lint` + `npm run build` čisté.

## 2026-06-14 — ✅ Fáze 25 – Archivace a mazání kontaktů v Oslovení

- **Archivace:** `prospects` dostává `deletedAt`/`deletedBy`. Akce „Archivovat" v detailu kontaktu (admin/member).
- **Filtrace:** všechny pohledy Oslovení filtrují `!deletedAt` — seznam, vyhledávání (Cmd+K), dashboard (prospect stats), attention feed (follow-upy).
- **Archiv stránka:** typ „Oslovení" přidán, akce Obnovit + Trvale smazat. Hromadné smazání: checkbox výběr + batch delete (přeskočí záznamy s vazbami).
- **Trvalé smazání:** constraint check — konvertovaný prospekt nelze smazat. Při smazání se odstraní i `outreachEmails` + `activity` záznamy.
- **Archive API + helper:** `prospects` přidán do `validCollections` a `entityTypeMap`, constraint check, `permanentlyDelete` maže outreachEmails.
- `npm run lint` + `npm run build` čisté.

## 2026-06-14 — ✅ Fáze 24 – Override odesílatele oslovení

- **Efektivní odesílatel:** `senderEmail = userDoc.senderEmail ?? user.email`, `senderName = userDoc.senderName ?? displayName`. Bez override beze změny chování.
- **Validace:** `senderEmail` musí být na `@solopixel.cz` (`SENDER_DOMAIN` v `lib/email.ts`), jinak 400.
- **Users API:** PATCH přijímá `senderEmail`/`senderName` (jen admin, whitelist).
- **Správa uživatelů:** nový sloupec „Odesílatel" se dvěma inline inputy (e-mail + jméno), save on blur.
- **Profil:** read-only zobrazení odesílatele s poznámkou „Odesílatele nastavuje administrátor".
- **Dialog odeslání:** zobrazuje „Odesláno z: Jméno <email>" pod příjemcem.
- **User schema:** rozšířen o `senderEmail`, `senderName`.
- `npm run lint` + `npm run build` čisté.

## 2026-06-13 — ✅ Fáze 23 – Sjednocení domény na solopixel.cz

- `lib/siteUrl.ts` — centrální konstanty `WEB_URL`, `DEMO_URL`.
- Všechny `solopixel.eu` v kódu, šablonách a env nahrazeny za `solopixel.cz`.
- `npm run lint` + `npm run build` čisté.
- Manuální kroky: Vercel doména, Firebase Auth, Resend webhook, env redeploy.

## 2026-06-13 — ✅ Fáze 22 – HTML šablona oslovení (SoloPixel design)

- **Pevná HTML šablona:** `lib/email-templates/outreach.ts` — `renderOutreachEmail({ jmeno, odkaz })` vrací `{ html, text }`. HTML: brandový tabulkový layout SoloPixel (header s logem, CTA tlačítko, 4 body „Co v demu uvidíte", tip box, sign-off, compliance patička). Plain-text fallback pro doručitelnost.
- **Napojení na odesílání:** `lib/email.ts` zjednodušen — `renderTemplate` odstraněn, nahrazen `renderSubject` (jen předmět). Prospect send_email action a template test API používají `renderOutreachEmail` + `text` fallback do Resendu.
- **Nastavení → Šablony:** sekce zjednodušena — editovatelný jen předmět, tělo v iframe náhledu (ukázkové „Jan Nováku" + demo URL). Info „Tělo je v jednotném designu SoloPixel".
- **Dialog odeslání (detail prospekta):** náhled přepnut na HTML iframe s reálným oslovením a odkazem. Template type zjednodušen na `{ subject }` (bez `body`).
- **Default předmět:** `{{jmeno}}, takhle dnes vypadá vizitka, co pracuje za vás`. Fallback odkaz: `https://demo.solopixel.cz` pokud prospekt nemá `demoUrl`.
- `npm run lint` + `npm run build` čisté.

## 2026-06-13 — ✅ Fáze 21 – Nastavení jako rozcestník

- `/nastaveni` předěláno z redirectu na rozcestník s dlaždicemi: Uživatelé (admin), Šablony (admin), Archiv (admin+member), Provize (admin+member), Můj profil (všichni).
- Dlaždice filtrované dle role — member vidí jen Archiv, Provize, Profil.
- Sidebar: „Nastavení" nyní viditelné pro admin+member (ne jen admin); samostatný odkaz „Archiv" odstraněn (přístup přes rozcestník).
- `npm run lint` + `npm run build` čisté.

## 2026-06-13 — ✅ Fáze 20 – Mazání a archivace

- **Archivace (měkké smazání):** `deletedAt` + `deletedBy` na `clients`, `instances`, `leads`, `tickets`. Akce „Archivovat" na detailu klienta (admin/member). Dialog s potvrzením.
- **Kaskáda u klienta:** archivace klienta archivuje instance, tickety (otevřené) a zruší předplatné (`cancelled`). Faktury a provize zůstávají.
- **Filtrace archivovaných:** všechny seznamy, vyhledávání (Cmd+K), dashboard (leady, onboarding, aktivita), attention feed (tickety, leady), provize, API routes, sales-clients helper — filtrují `!deletedAt`.
- **Detail archivovaného:** baner „Archivováno" s datem + tlačítko „Obnovit" (admin/member).
- **Archiv stránka (`/nastaveni/archiv`):** tabulka archivovaných záznamů s filtrem dle typu. Akce Obnovit + Trvale smazat (jen admin). Trvalé smazání vyžaduje přepsání názvu a ověřuje vazby (409 pokud existují).
- **API `POST /api/archive`:** akce `archive` (+ kaskáda), `restore`, `delete` (admin only, constraint check). `GET /api/archive` — list archivovaných.
- **Helper:** `lib/archive.ts` — `archiveDocument`, `restoreDocument`, `cascadeArchiveClient`, `checkDeleteConstraints`, `permanentlyDelete`.
- **Nastavení layout:** rozšířen na admin+member (pro přístup k archivu).
- **Sidebar:** „Archiv" viditelný pro admin+member.
- Faktury: žádná mazací akce — beze změny, jen storno.
- `npm run lint` + `npm run build` čisté.

## 2026-06-13 — ✅ Fáze 19 – Přejmenování Prospekti → Oslovení

- Všechny viditelné UI texty „Prospekti/prospekt/prospekta" přejmenovány na „Oslovení / kontakt".
- Sidebar: „Oslovení". Cmd+K: placeholder a skupina „Oslovení". Aktivita: badge „Oslovení". Attention feed: „Follow-up" bez slova prospekt.
- Stránka `/prospekti`: nadpis „Oslovení", „Přidat kontakt", „Žádné kontakty k oslovení". Dialogy: „Přidat kontakt", „CSV Import kontaktů".
- Detail: toasty s „kontakt" místo „prospekt". Šablona oslovení: „kontaktů" místo „prospektů".
- Profil: výchozí stránka „Oslovení".
- Spec: `data-model.md` — poznámka „v UI zobrazeno jako »Oslovení«" u kolekce `prospects`.
- URL, kolekce, API, typy a proměnné beze změny.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 18 – Profil uživatele

- **Stránka `/profil`:** 3 záložky — Profil (fotka, jméno, telefon, e-mail readonly, sazba provize u sales), Zabezpečení (změna hesla přesunutá z dialogu, info o účtu), Preference (vzhled light/dark/system přes next-themes, výchozí stránka po přihlášení v localStorage).
- **Profilová fotka:** upload s client-side resize na 256×256 (canvas center-crop), Storage `avatars/{uid}.jpg`, `photoURL` propsán do `users` doc i Firebase Auth. Tlačítko „Odebrat fotku".
- **API `PATCH /api/me`:** whitelist polí (displayName, phone, photoURL) — cizí pole ignorována. `GET /api/me` vrací i Auth metadata (createdAt, lastSignIn).
- **UserAvatar komponenta:** `components/user-avatar.tsx` — fotka → fallback iniciály s deterministickou barvou dle uid. Použita v topbaru.
- **Topbar:** avatar menu — „Změnit heslo" nahrazeno „Můj profil" → `/profil`. Zobrazuje `displayName` a `photoURL` (načteno z DB v layoutu).
- **Login redirect:** respektuje `spx-default-page` z localStorage.
- **Storage rules:** `avatars/{uid}.jpg` — write jen vlastní uid, max 2 MB, `image/*`; read pro přihlášené.
- **User schema:** rozšířen o `photoURL`, `phone`.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 17 – Sales vidí jen své klienty

- **Klienti:** server query `where('salesOwnerUid', '==', uid)` pro sales; detail → `notFound()` pro cizí klienty.
- **Auto-přiřazení:** POST `/api/clients` — sales uživatel má `salesOwnerUid = uid` automaticky; payload je ignorován.
- **API guard:** GET/PATCH `/api/clients/[id]` — sales smí pouze vlastní; PATCH `salesOwnerUid` ignoruje z sales payloadu.
- **Vlastník = kdokoli:** select „Obchodní vlastník" rozšířen na všechny aktivní uživatele (admin si může přiřadit klienta na sebe). Provize vzniká jen vlastníkům s rolí sales (nezměněno).
- **Konverze leadu:** `salesOwnerUid` se nyní propisuje z `ownerUid` bez ohledu na roli (ne jen pro sales).
- **Navázaná data utěsněna pro sales:**
  - **Tickety:** stránka `/tickety` filtruje na tickety vlastních klientů; dialog „Nový ticket" nabízí jen vlastní.
  - **Podklady:** API `/api/submissions` filtruje submissions na submissions navázané na vlastní klienty.
  - **Vyhledávání (Cmd+K):** klienti a tickety filtrováni na vlastní.
  - **Aktivita:** stránka `/aktivita` + API `/api/activity/list` — client/ticket záznamy jen pro vlastní klienty.
  - **Dashboard:** onboarding přehled jen vlastních klientů; recent activity filtruje client/ticket entity.
  - **Attention feed:** tickety jen vlastních klientů; submissions pro sales skryté.
- **Helper:** `lib/sales-clients.ts` — `getSalesClientIds(uid, role)` pro opakované použití.
- **Firestore rules:** `clients` read — admin/member vše, sales jen `salesOwnerUid == uid`.
- **Dokumentace:** `project.md` aktualizováno — sales vidí jen vlastní klienty, leady/prospekti sdílené, auto-přiřazení.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 16 – Provizní systém pro obchodníky

- **Schémata:** `lib/schemas/commission.ts`, `clientSchema` rozšířen o `salesOwnerUid`, `userSchema` o `commissionRate`.
- **Vznik provize při zaplacení:** invoice PATCH handler „paid" — vytvoří provizi (doc ID = invoiceId, idempotentní) pokud klient má `salesOwnerUid` s rolí sales. Sazba = `users.commissionRate` ?? `settings/commission.defaultRate`. Zaokrouhlení na celé Kč.
- **Storno:** pending provize → `reversed`; paid provize → záporný záznam `{invoiceId}-reversal` (pending, odečte se v příštím vyúčtování).
- **Konverze leadu:** „Vyhráno" → pokud lead `ownerUid` je sales, nastaví `clients.salesOwnerUid`.
- **Detail klienta:** select „Obchodní vlastník" (sales uživatelé, mění jen admin/member) + logActivity.
- **Admin stránka `/provize`:** souhrn per obchodník (sazba, k vyplacení, vyplaceno letos), tabulka záznamů s filtry (obchodník, stav). Checkbox výběr → „Označit vyplacené" s poznámkou + „Kopírovat podklad" do schránky.
- **Sales stránka `/moje-vizitky`:** souhrn (čeká, vyplaceno letos, měsíční provize, sazba), tabulka mých klientů (stav, vizitka, tarif, cena/měs., provize/měs.), tabulka provizí (klient, částka, stav, datum).
- **Nastavení → Šablony:** default sazba provize (% input + uložit).
- **Users API:** rozšířeno o `commissionRate` update. Users page: role select doplněn o „Obchodník".
- **Sidebar:** „Moje vizitky" (Obchod, jen sales), „Provize" (Finance, admin/member).
- **Firestore rules:** `commissions` read (sales vlastní / admin+member vše), write deny. `settings` read pro přihlášené, write admin.
- **Composite indexy:** `commissions(salesUid, status)`, `commissions(status, earnedAt)`.
- **project.md:** aktualizována sekce o sales roli (výjimka — vidí provize a předplatné svých klientů).
- **UI komponenta:** `components/ui/checkbox.tsx`.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 15 – Dashboard layout v2

- **Nové rozložení dashboardu:** hlavní grid `lg:grid-cols-3` — levý sloupec (col-span-2): feed Vyžaduje akci (max 8 + „dalších N") → quick stats → onboarding přehled; pravý sloupec: kompaktní aktivita → oslovení tento týden → oslovování celkem.
- **Kompaktní aktivita:** jednořádkové záznamy, kruhový avatar s iniciálami (5×5 px, deterministická barva z UID), truncate text, relativní čas vpravo (`teď`, `2 h`, `včera`), max 6 záznamů. Hlavička „Aktivita" + odkaz „Vše →" na `/aktivita`.
- **Karta „Oslovení tento týden":** odesláno / otevřelo / kliklo na demo z `outreachEmails` (pro sales jen vlastní).
- **Karta „Oslovování celkem":** přesun ze spodní sekce do pravého sloupce (3 čísla: osloveno / reaguje / konverze).
- **Stránka `/aktivita`:** plný log aktivity s filtry (uživatel, typ entity, období od/do), server-side stránkování po 50 s „Načíst další". Proklik na entitu, avatar, badge entity typu, čas. EmptyState pro prázdné výsledky. API `GET /api/activity/list?cursor=`.
- **Sidebar:** položka „Aktivita" v sekci Přehled pod Dashboard (ikona `History`), viditelná všem.
- **Admin tabulka obchodníků:** zůstává pod gridem na celé šířce.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 14 – E-mailové oslovení (Resend)

- **Resend integrace:** `npm i resend svix`, `lib/email.ts` — `sendOutreachEmail()` + `renderTemplate()` (plain text → HTML s paragrafy). Env: `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`.
- **Schémata:** `lib/schemas/outreach-email.ts` (status enum, statusOrder), prospect schéma rozšířeno o `demoUrl`.
- **Šablona oslovení (Nastavení → Šablony):** editor předmětu + těla s placeholdery `{{jmeno}}` a `{{odkaz}}`, tlačítko „Testovací e-mail" (pošle na adresu přihlášeného). API `GET/PUT/POST /api/templates/outreach-email`.
- **Odeslání z prospekta:** dialog s editovatelným oslovením (5. pád) a náhledem předmětu/těla. Route handler `POST /api/prospects/[id]` action=`send_email` — Resend send → doc `outreachEmails` → activity log → prospect status `contacted` (pokud `new`) + `lastTouchAt` + `nextFollowUpAt` (+3 pracovní dny). Ochrana: max 1 oslovení / 7 dní (429 s vysvětlením). Bez e-mailu nebo `demoUrl` = deaktivované tlačítko s důvodem.
- **Webhook `/api/webhooks/resend`:** ověření podpisu (svix), eventy `delivered`/`opened`/`clicked`/`bounced`/`complained`. Status se upgraduje (vyšší přepisuje nižší, bounced/complained vždy). Activity log: otevřel / kliknul na demo ✨ / nedoručitelné. `bounced` → prospect `unreachable` pokud nemá telefon.
- **Attention feed:** „Kliknul na demo — zavolej!" pro vlastníka prospekta (zmizí po dalším kontaktu).
- **Viditelnost v UI:** `demoUrl` pole ve formuláři a CSV importu, ikona `Monitor` v tabulce s proklikem. Sloupec posledního e-mail stavu (StatusBadge, kliknuto = ring highlight). Detail prospekta: odkaz na demo vizitku.
- **Status mapy:** `outreachEmailStatus` v `lib/status.ts`.
- **Firestore rules:** `outreachEmails` read pro přihlášené, write deny.
- **Composite index:** `outreachEmails(prospectId, sentAt)`.
- `npm run lint` + `npm run build` čisté.

**Manuální kroky pro uživatele:** (1) Resend: ověřit doménu solopixel.cz (DKIM/SPF), (2) API klíč → `RESEND_API_KEY` do Vercel + `.env.local`, (3) webhook URL `https://<crm>/api/webhooks/resend` + signing secret → `RESEND_WEBHOOK_SECRET`, (4) redeploy.

## 2026-06-12 — ✅ Fáze 13 – Prospekti (zásobník oslovení)

- **Zod schéma:** `lib/schemas/prospect.ts` — `prospectSchema`, `prospectFormSchema`, `contactFormSchema` + typy.
- **Activity rozšíření:** `entityType` nyní zahrnuje `"prospect"` v schématu, helperu i API.
- **Status mapy:** `lib/status.ts` — `prospectStatus`, `prospectChannel`, `prospectResult` se stavovými barvami.
- **API route handlers:**
  - `GET/POST /api/prospects` — seznam se stránkováním (cursor, limit 50), ruční přidání s deduplikací (e-mail / jméno+firma).
  - `GET/PATCH /api/prospects/[id]` — detail, editace.
  - `POST /api/prospects/[id]` — akce: `claim` (transakce brání souběhu), `release`, `contact` (zápis do activity + stav + follow-up), `convert` (vytvoří lead source=outreach), `not_interested`, `unreachable`.
  - `POST /api/prospects/import` — CSV import: deduplikace (e-mail / jméno+firma), batched writes po 500, `importBatchId`.
- **Stránka `/prospekti`:** záložky Volní/Moji/Všichni, filtry stav/vlastník/město/text, tabulka s řádkovou akcí Zabrat (optimistické UI + 409 toast), stránkování „Načíst další".
- **Detail prospekta (Sheet):** všechna pole, StatusBadge, odkaz na profil. Akce: Zapsat kontakt (kanál, výsledek, poznámka, follow-up), Převést na lead, Nemá zájem, Nedostupný, Uvolnit. Historie kontaktů přes ActivityTab.
- **CSV import dialog:** upload → automatické mapování sloupců → náhled 10 řádků → import s počtem nových/přeskočených.
- **Ruční přidání:** dialog s deduplikací (409 conflict).
- **Attention feed:** follow-up prospektů dnes/po termínu (jen vlastníkovy pro sales).
- **Dashboard:** sekce „Oslovování" — osloveno tento týden / reaguje / konvertováno. Admin/member vidí tabulku rozpad po obchodnících (zabráno, osloveno, reaguje, konverze).
- **Cmd+K:** prohledává prospekty (jméno, firma, město).
- **Sidebar:** „Prospekti" v sekci Obchod, mezi Leady a Klienti, ikona `BookUser`.
- **Firestore rules:** `prospects` read pro přihlášené, write deny (vše přes admin SDK).
- **Composite indexy:** `prospects(ownerUid, lastTouchAt)`, `prospects(status, lastTouchAt)`, `prospects(ownerUid, nextFollowUpAt)`.
- **UI komponenta:** `components/ui/textarea.tsx` (shadcn pattern).
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Zprovoznění formuláře podkladů na produkci (debugging)

Odkaz z CRM vracel 404 / „Neplatný odkaz". Tři nezávislé příčiny, postupně odhalené a opravené:

1. **Formulář nebyl na produkčním webu** — stránka `/vizitka-formular` žila jen na větvi `fixing` v solopixel-web, produkce (`main`) ji neměla. Fix: merge + deploy (spolu s migrací domény na solopixel.eu).
2. **Firestore/Storage rules nebyly nikdy nasazené** — `firebase deploy` ze spx-core mířil do cizího projektu „staging" (starý `firebase use` v globální konfiguraci, chybělo `.firebaserc`). Fix: přidán `.firebaserc` s `markly-1bd84` + `firebase use markly-1bd84` + deploy rules a indexů.
3. **Web na Vercelu neměl `NEXT_PUBLIC_FIREBASE_*` env proměnné** — klientský SDK se připojoval k `projects/undefined` (ověřeno v Network tabu na URL Firestore channel requestu). Fix: doplnění env proměnných ve Vercelu (projekt webu) + redeploy.

Vedlejší opravy: CRM base URL formuláře přes `NEXT_PUBLIC_CARD_FORM_BASE_URL` (default `www.solopixel.eu/cs/...`); dialog předplatného umí „Platí od" / „Příští fakturace" pro import stávajících klientů.

**Ponaučení pro příště:** při deploy vždy zkontrolovat řádek `Deploying to 'markly-1bd84'`; u nové stránky závislé na Firebase ověřit env proměnné v cílovém prostředí; `projects/undefined` v Network tabu = chybějící `NEXT_PUBLIC_FIREBASE_PROJECT_ID` v buildu.

## 2026-06-12 — ✅ Fáze 8 – Nasazení na Vercel

- Build čistý, žádná tajemství v repu (.env.local v .gitignore).
- Session cookie `secure: true` v produkci ověřeno.
- Vercel.json nepotřeba (Next.js auto-detect).
- Manuální kroky: env proměnné ve Vercel UI, firebase deploy (rules + indexy + storage), authorized domains, smoke test.

## 2026-06-12 — ✅ Fáze 12 – Akční dashboard

- `lib/attention.ts`: server-side agregace položek vyžadujících akci (faktury po splatnosti, urgentní tickety, stagnující leady, nevyřízené podklady, onboarding úkoly po termínu).
- Feed „Vyžaduje akci": seznam s ikonami, barvami dle severity, prokliky. Prázdný stav „Vše vyřízeno".
- Finanční řádek (admin/member): MRR, zaplaceno/vyfakturováno tento měsíc, pipeline hodnota, mini sloupcový graf (recharts) zaplacených faktur za 12 měsíců.
- Onboarding přehled: klienti v onboardingu s progress barem úkolů, zvýraznění zaseknutých.
- Aktivita týmu: posledních 10 záznamů s relativním časem a prokliky.
- Sales role: ořezaný dashboard bez financí, jen vlastní položky.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 11 – Redesign (teal vzhled)

- Theme tokeny: primary teal-600 (light) / teal-400 (dark), radius 0.5rem, sidebar zinc-50/zinc-925.
- `lib/status.ts`: jednotný systém stavových barev (zelená/žlutá/červená/modrá/šedá) pro všechny entity.
- `lib/format.ts`: `formatCurrency()`, `formatNumber()`, `formatDate()` přes Intl.NumberFormat/DateTimeFormat.
- Sdílené komponenty: `StatusBadge`, `PageHeader`, `EmptyState`.
- Sidebar: seskupený do bloků (Přehled, Obchod, Provoz, Finance) s drobnými nadpisy.
- Logo SPX Core v teal barvě.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 10 – Role sales (obchodník)

- Třetí role `sales` v user schema, auth, custom claims.
- `requireRole()` podporuje více rolí (`requireRole('admin', 'member')`).
- Firestore rules: `invoices`/`subscriptions` read jen admin/member (ne sales).
- API ochrana: invoice/subscription route handlers vyžadují admin/member.
- Sidebar: Fakturace jen admin/member, Nastavení jen admin.
- Server-side ochrana `/fakturace` (requireRole), detail klienta nepředává finanční data sales uživateli.
- Dashboard pro sales: bez karty faktur po splatnosti.
- Správa uživatelů: role „Obchodník" v selectu.
- Datový model a project.md aktualizovány.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 9 – Podklady z webového formuláře

- Firestore rules: `card-tokens` (public get, list pro přihlášené), `card-submissions` (public create s validací, read pro přihlášené).
- Storage rules: `cards/{token}/{fileName}` (public read/write, max 5 MB, images).
- Zod schémata: `card-token.ts`, `card-submission.ts`. Data model aktualizován.
- Generování odkazu z detailu klienta: tlačítko „Poslat formulář podkladů", nanoid token, kopírování URL, detekce existujícího tokenu.
- Stránka `/podklady` v sidebaru: tabulka submissions, detail v Sheet (po sekcích), akce „Označit zpracované".
- Dashboard: karta „Nevyřízené podklady" s počtem a proklikem.
- API: `GET/POST /api/card-tokens`, `GET /api/submissions`, `PATCH /api/submissions/[id]`.
- `npm run lint` + `npm run build` čisté.

## 2026-06-12 — ✅ Fáze 7 – Doplňky a dotažení

- `useCollection<T>` hook pro realtime Firestore listenery (onSnapshot, unsubscribe, loading/error).
- Globální vyhledávání Cmd+K: cmdk dialog, API `GET /api/search?q=`, prohledává klienty/leady/tickety.
- Správa hesel: změna vlastního hesla (reauthenticate + updatePassword), admin reset hesla, zapomenuté heslo na login stránce.
- Task schema rozšířen o `ticketId`.
- Filtry ticketů rozšířeny: stav, typ, priorita, klient.
- Storage rules: ticket přílohy (max 10 MB, images/PDF).
- `npm run lint` + `npm run build` čisté.

## 2026-06-11 — ✅ Fáze 6 – Úkoly, tickety a dashboard

- `/ukoly`: seznam Moje/Všechny, filtr, checkbox dokončení, dialog nového úkolu (klient, řešitel, termín), overdue zvýraznění.
- `/tickety`: tabulka (typ, titul, klient, priorita, stav, stáří), filtr dle stavu, dialog nového ticketu, detail v Sheet se změnou stavu.
- `/`: dashboard s 4 kartami (pipeline leadů, faktury po splatnosti, otevřené tickety, moje úkoly) s prokliky, sekce dnešních/zpožděných úkolů.
- `/nastaveni/sablony`: správa onboarding šablony (kroky s offsetDays), integrováno s konverzí leadu.
- Záložky Úkoly a Tickety na detailu klienta s reálnými daty + metriky na záložce Přehled.
- API: tasks CRUD, tickets CRUD, templates GET/PUT.
- Firestore rules: tasks status update, tickets create/update, templates write pro admin.
- Composite indexy pro tasks a tickets.
- `npm run lint` + `npm run build` čisté.

## 2026-06-11 — ✅ Fáze 5 – Fakturace a předplatné

- Předplatné na detailu klienta: karta s tarifem, cenou, cyklem, stavem + dialog založení/úpravy. Tarify v `lib/plans.ts`.
- `/fakturace`: tabulka faktur (číslo, klient, částka, vystaveno, splatnost, stav), 3 stat karty (po splatnosti, vystaveno, zaplaceno tento měsíc), filtr dle stavu.
- Nová faktura: dialog s klientem, částkou, splatností. Číslo RRRR-NNN z transakce nad `counters/invoices`.
- Akce: zaplaceno, stornovat. Overdue se odvozuje při čtení.
- Záložka Faktury na detailu klienta s tabulkou filtrovanou na klienta.
- API: subscriptions CRUD, invoices CRUD. Composite index `invoices(clientId, issuedAt)`, `invoices(status, dueAt)`.
- `npm run lint` + `npm run build` čisté.

## 2026-06-11 — ✅ Fáze 4 – Leady a pipeline

- Kanban board `/leady` s drag & drop (@dnd-kit/core), sloupce dle fáze (Nový→Onboarding).
- Přepínač Kanban / Tabulka (TanStack Table s filtry fáze/zdroj/vlastník).
- Karta leadu: jméno, firma, hodnota, zdroj, vlastník, stáří.
- Detail leadu v Sheet: všechna pole, aktivita, akce Vyhráno/Ztraceno.
- Konverze Vyhráno: vytvoří klienta, generuje onboarding úkoly ze šablony.
- Ztraceno: dialog s povinným důvodem.
- Dialog nového leadu (jméno, firma, kontakty, zdroj, hodnota, vlastník).
- API: GET/POST /api/leads, GET/PATCH/POST /api/leads/[id].
- Firestore rules: leads stage update pro přihlášené, index leads(stage, updatedAt).
- `npm run lint` + `npm run build` čisté.

## 2026-06-11 — ✅ Fáze 3 – Klienti a DBC instance

- Seznam klientů `/klienti`: TanStack Table (jméno, firma, email, stav, slug, počet instancí, poslední aktivita), fulltext filtr, filtr dle stavu, dialog „Nový klient" (react-hook-form + zod).
- Detail klienta `/klienti/[id]`: hlavička se stavem a akcí Upravit, záložky Přehled/Instance/Faktury/Úkoly/Tickety/Aktivita.
- Instance tab: tabulka instancí klienta, přidání/úprava (doména, slug, stav, verze, features, repo/deploy URL, odkaz na vizitku).
- Aktivita tab: timeline z kolekce `activity`, přidání poznámky.
- `lib/activity.ts` — helper `logActivity()` volaný ze všech mutací.
- API routes: `POST/PATCH /api/clients`, `GET /api/clients/[id]`, `POST/PATCH /api/instances`, `GET/POST /api/activity`.
- Data čte Server Component přes admin SDK; mutace přes route handlers.
- `npm run lint` + `npm run build` čisté.

## 2026-06-11 — ✅ Fáze 2 – Auth a role

- Login stránka: e-mail + heslo, react-hook-form + zod validace, české chybové hlášky.
- Session cookie auth: `POST /api/auth/session` (admin SDK → httpOnly cookie), `DELETE` pro logout. `lib/auth.ts` s `getCurrentUser()`, `requireAuth()`, `requireRole()`.
- Ochrana rout: `app/(app)/layout.tsx` server-side redirect, middleware pro cookie existence check.
- Custom claims `role: admin | member`. Helper `requireRole('admin')` pro route handlers.
- Bootstrap skript `scripts/create-admin.ts` (tsx) — funguje proti emulátoru i produkci.
- Správa uživatelů `/nastaveni/uzivatele/` (admin only): tabulka, dialog „Přidat uživatele" (email, jméno, role → Auth + Firestore), deaktivace, změna role.
- Topbar: avatar menu s e-mailem, rolí a funkčním odhlášením.
- Firestore rules: čtení pro přihlášené, `users` zápis jen admin, activity append-only, ostatní kolekce deny write.
- `npm run lint` + `npm run build` čisté.

## 2026-06-11 — ✅ Fáze 1 – Základ aplikace (scaffold)

- Next.js 16.2.9 (App Router, TS strict, bez src/), React 19, Tailwind CSS 4, ESLint.
- shadcn/ui (Base UI, zinc, CSS variables): button, input, label, card, table, dialog, dropdown-menu, select, badge, tabs, sonner, sheet, avatar, separator, skeleton.
- Firebase SDK (client lazy init + admin singleton), `.env.example`, `firebase.json` s Emulator Suite (auth, firestore, storage), `firestore.rules` (deny-all), `firestore.indexes.json` (prázdné), npm script `emulators`.
- Dark mode přes `next-themes` (class strategy), přepínač v topbaru.
- Layout shell: `app/(app)/layout.tsx` — sidebar (lucide ikony, aktivní stav) + topbar (search placeholder, dark mode toggle, avatar menu). Na mobilu sidebar v Sheet.
- Placeholder stránky: Dashboard, Leady, Klienti, Fakturace, Úkoly, Tickety, Nastavení (se Skeleton), login placeholder.
- Zod schémata všech entit z data-model.md: users, clients, instances, leads, subscriptions, invoices, tasks, tickets, activity.
- `npm run lint` + `npm run build` čisté.

## 2026-06-11 — ✅ Založení projektu – kontext, datový model, prompty fází

- Vytvořen kompletní základ AI workflow: `CLAUDE.md`, `spec/context/` (agents, project, data-model, workflow), `spec/plans/`, `spec/prompts/` (přehled + fáze 1–6).
- Rozhodnutí: Next.js 16 (App Router) + React 19 + TS + Tailwind 4 + shadcn/ui; Firebase (Firestore, Auth s custom claims, Storage); Vercel hosting; malý tým s rolemi admin/member; UI česky bez i18n.
- Rozsah CRM: klienti + DBC instance, leady/pipeline (kanban), fakturace/předplatné, úkoly + onboarding šablony, tickety (bug/change request).
- Další krok: spustit fázi 1 (`spec/prompts/01-zaklad.md`) v Claude Code.
