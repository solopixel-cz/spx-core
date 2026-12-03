# Core redesign: průběh

Zadání: `spec/assign/zadani-core-redesign.md`, design systém: `spec/design/core/README.md` (závazný).
Větev `v2.0.0` z `main` (2. 12. 2026), verze 2.0.0.

## Fáze 1: základ (2. 12. 2026, schváleno)

Hotovo:
- **Tokeny** (`app/globals.css`): hodnoty podle README pro světlý i tmavý režim (názvy shadcn proměnných zůstaly). Nové `--mint`, `--mint-soft`, `--teal`, `--beige`, `--navy`, k tomu pomocné `--mark` (čtvereček v primárním tlačítku a zaškrtávátku), `--hover`, `--table-head` a paleta stavů `--st-*`. Zaoblení: pilulka 8, pole 12, karta 20, okno 24, tlačítka plně zaoblená.
- **Písma** (`app/layout.tsx`): Figtree (text) + Bricolage Grotesque (nadpisy, 800), přes `next/font`. Saira, Geist i Geist Mono odebrané. Caveat se přidá až s dashboardem (fáze 3), jinde se nepoužívá.
- **Boční panel** (`app-sidebar.tsx`): bílý 248 px (tmavý režim navy), logo SoloPixel + štítek Core, skupiny bez velkých písmen, aktivní položka navy s mint čtverečkem, počty v odznacích, dole uživatel s menu (profil, notifikace, odhlášení, přesunuto z horní lišty) a verze. Pod 1024 px sbalený na ikony, na mobilu vysouvací menu jako dřív.
- **Počty v odznacích** (`lib/nav-counts.ts`): jen čísla, která už počítá dashboard, a jen to, co chce akci: Oslovení = follow-upy na dnes a po termínu, Podklady = nezpracované, Backlog = klient v HUBu čeká na odpověď, Fakturace = po splatnosti. Obchodník vidí jen počet u Oslovení (své). Chyba dotazu odznak schová.
- **Horní lišta** (`app-topbar.tsx`): 68 px, přilepená, průhledná s rozmazáním (lišta je teď uvnitř posuvné oblasti, aby pod ní obsah prosvítal). Vlevo ⌘K, vpravo Obnovit, Tmavý režim, Upozornění (nové = mint čtvereček místo čísla, počet zůstal v aria-label a v seznamu).
- **Hlavička stránky** (`page-header.tsx`): nadpis 32 / 1.05, −1 px, nový nepovinný `description` (věta pod nadpisem), akce vpravo, nástup animací. Stejný nadpis i na stránkách s vlastní hlavičkou (Nastavení, Profil, formuláře, dashboard).
- **Základní prvky** (`components/ui`):
  - `button`: primární navy s mint čtverečkem u ikony vlevo (pixel při najetí vyskočí), nová varianta `mint` (akce v kartě), `outline` = sekundární s okrajem 1,5 px, `ghost` = ikonové 38 px. Ikona za textem u primárního tlačítka se označí `data-icon="inline-end"`.
  - `card` (zaoblení 20, okraj, vnitřek 20, nadpis Bricolage 18), `badge`, `input`, `textarea`, `select` (okraj 1,5 px, fokus mint záře), `tabs` (podtržení navy), `checkbox` (17 px, navy s mint fajfkou), `skeleton` (lesk), `dropdown-menu` (zaoblení, jemný stín).
  - `StatusBadge` + `lib/status.ts`: pilulka 8 se čtverečkem, tóny `mint` a `navy` přidané. Reaguje a Nápad = mint, Klient (převedený) = navy, ostatní podle tabulky v README. Při změně stavu pilulka poskočí.
- **Pohyb** (`globals.css`): `animate-rise`, `animate-pop`, `animate-pop-dot`, `animate-shimmer`, `animate-slide-in`, `animate-scale-in`, `animate-toast-in`, `animate-grow`, křivka `cubic-bezier(.2,.9,.3,1)`. Při `prefers-reduced-motion` je vše vypnuté (i přechody).
- Přilepené panely na stránkách (`lg:top-6`) posunuté pod novou lištu.

Poznámky k fázi 2 a dál:
- Filtry na seznamech jsou zatím záložky (teď s podtržením), na čipy se předělají ve fázi 2.
- `text-primary` se na řadě míst používal jako akcentová barva odkazů. Ve světlém režimu je teď navy, odkazy převedu na `text-teal` při přestylování stránek.
- Čísla faktur jsou zatím v monospace (README to zakazuje), opraví se s tabulkami ve fázi 2.
- Věty pod nadpisy (`description`) doplním se stránkami ve fázi 2, ať se nemění obsah ve fázi 1.
- Hledání v ⌘K dnes neumí faktury, proto lišta dál říká „Hledat klienta, doménu, ticket…“ (předloha má „fakturu“). Rozšíření hledání je fáze 4.

Ověřeno: `tsc` a lint čisté (jen známá varování `watch()`), `next build` prochází, v prohlížeči dashboard, Oslovení a detail oslovení ve světlém i tmavém režimu (1440 px).

Pozor: Tailwind (Turbopack) neumí v arbitrární třídě obrázek SVG s uvozovkami, dekorace panelu je proto obyčejná třída `.sidebar-grid` v `globals.css`. Tailwind navíc skenoval i `spec/` (předlohy a poznámky), proto `@source not "../spec"` v `globals.css`.

## Fáze 2: seznamy (2. 12. 2026, schváleno)

Fáze 1 commitnutá lokálně jako `2a8e1fa` (bez pushe).

Hotovo:
- **Společné prvky:**
  - `filter-bar.tsx`: `FilterChips` (čipy pohledů s počty, aktivní navy s mint počtem), `FilterSearch` (260 px s lupou), `FilterSelect` (bez filtru „Stav“, s filtrem „Stav: Reaguje“ a navy okraj).
  - `ui/table.tsx`: hlavička `#FAFBFB` 12 / 700, řádek 52 px, najetí `--hover`, vybraný mint-soft, čísla tabulární. Nové `TableShell` (karta 20) a `TableSummary` („Zobrazeno X z Y“).
  - `name-cell.tsx`: avatar s iniciálami (zaoblení 10) + jméno tučně + firma šedě.
  - `kpi-card.tsx`: KPI karta (`alert` = světle červená, `mint` = chce akci) a `KpiGrid`.
  - `bulk-archive-bar.tsx`: navy lišta dole uprostřed („N vybraných“, akce stránky, Archivovat, zavřít), volitelné `actions`.
  - `lib/format.ts`: `formatDueDay` („po termínu“, „dnes 10:00“, „zítra“, „pá“, datum).
  - Bez stínů pod kartami (`shadow-xs` pryč z obalů).
- **Oslovení:** čipy Volní / Moji / Všichni s počty, hledání, výběry s hodnotou. Firma pod jménem, signály (demo, e-mail, voláno) jako ikony vedle stavu, follow-up relativně. Kategorie a Poslední kontakt jen od 1440 px, na 1280 px tabulka nepřetéká (ověřeno: 966 px obsahu na 966 px místa). Akce řádku v `⋯`, Zabrat zůstalo jako tlačítko.
  - Hromadné akce: **Změnit stav** (Nemá zájem, Nedostupný) a **Přiřadit** (Mně = zabrat volné, Uvolnit). Obojí volá existující akce kontaktu (stejné jako detail, včetně zápisu do aktivity), nic nového v API. Přiřadit někomu jinému CRM neumí, proto chybí.
- **Klienti:** čipy přehledů s počty, hledání, výběry Stav a Typ, avatar podle README, stav a HUB v paletě stavů.
- **Fakturace:** KPI (po splatnosti zvýrazněné), čipy stavů, hledání čísla a klienta, tabulka Číslo / Klient / Částka / Vystaveno / Splatnost / Stav. Stav faktury přes `StatusBadge` + `invoiceStatus` (místo vlastní pilulky), čísla faktur bez monospace (i na detailu a v záložce klienta).
- **Moje fakturace:** stejně jako Fakturace, věta „Vystavuje … · příští číslo …“ je teď popis v hlavičce.
- **Domény:** KPI (klik = filtr), čipy, hledání, tabulka.
- **Podklady, Zpětná vazba z webu:** čipy místo záložek a karet s filtry, tabulka v kartě, souhrn.
- **E-mail marketing:** KPI karty, statistiky kampaní, tabulky v kartách (záložky Přehled / Kampaně / Šablony / Seznamy zůstaly, jsou to sekce, ne filtr).
- **Aktivita:** časová osa po dnech (Dnes, Včera, datum) v kartách, čtverec s ikonou podle druhu (mint hovor, navy změna stavu), čipy typů, výběr uživatele, Od / Do.
- **Náklady:** KPI karty, stavy plateb přes `StatusBadge` (`costEntryStatus` v `lib/status.ts`), upozornění v paletě.

Vynecháno (předloha ukazuje, CRM to nemá):
- Fakturace: „Další dávka předplatných“ (KPI) a výběr měsíce („Prosinec 2026“).
- Oslovení: přepínač seznam / nástěnka (nástěnka oslovení neexistuje).
- Aktivita: Export CSV a „Posledních 7 dní“ (zůstalo Od / Do).
- Náklady: prstencový graf. Rozpad podle kategorie zůstal jako pruhy, graf jde doplnit z existujících dat, pokud ho chceš.
- Nápověda zkratek pod tabulkou: až s klávesovými zkratkami ve fázi 4.

Ověřeno: `tsc` a lint čisté (jen známá varování), `next build` prochází. V prohlížeči Oslovení, Klienti, Fakturace a Domény ve světlém i tmavém režimu na 1440 a 1280 px. Okno prohlížeče se pod 1440 px nezmenší, 1280 px je proto ověřené v rámečku (iframe) širokém 1280 px.

## Fáze 3: detaily a nástroje (2. 12. 2026, schváleno)

- **Po schválení:** dashboard má při načítání skeleton celého rozložení (`dashboard-skeleton.tsx`, Suspense v `app/(app)/page.tsx`), dřív naskakovaly KPI postupně. Popis Kalendáře zkrácen na jeden řádek (šířka 62ch jako ostatní hlavičky).

- **Detail oslovení** (`prospect-detail-client.tsx`):
  - hlavička (jméno, firma · město · kategorie, Upravit + ⋯ s Demo vizitkou a Archivovat),
  - pruh průběhu Nový → Osloven → Reaguje → Klient (aktuální mint, hotové navy; Nemá zájem / Nedostupný jako pilulka vpravo),
  - vlevo Aktivita, vpravo panel 380 px s údaji (stav, poslední e-mail, follow-up, kontakty, kategorie, vlastník, zdroj) a „Další krok“ (Zapsat kontakt mint, Vytvořit klienta, Nemá zájem, Nedostupný, Uvolnit kontakt). Formuláře kontaktu a stavu se rozbalí v kartě jako dřív.
  - Záložka Oslovení (e-mail) zůstala, jen bez velkých písmen v popiscích.
- **Aktivita** (`activity-tab.tsx`, sdílí detail oslovení i klienta): pole na poznámku (Enter uloží), přepínač Vše / Poznámky / E-maily, časová osa se čtverečky (mint hovor, navy změna stavu, prázdný ostatní), autor a „dnes 9:12“. Po uložení poznámky se aktivita v detailu oslovení načte znovu (dřív se ukázala až po obnovení stránky).
- **Detail klienta** (`client-detail-client.tsx`): hlavička v kartě (avatar 64, jméno 28, stav a HUB v paletě stavů, kontakty a služby jako čipy, akce vpravo s primární „Faktura“), KPI (Předplatné měsíčně, Faktury, Tickety, Služby; tapnutí přepne záložku), záložky s počty, v Přehledu Předplatné + Poslední faktury, pod nimi Kontakty, Obchodní vlastník, Poznámky a Archivovat. Předplatné (`subscription-card.tsx`) podle předlohy: služba a cena v boxu, upozornění na akci jantarově, stav přes `StatusBadge`.
- **Nová faktura** (`invoice-form.tsx`): odběratel jako vybraná karta se „Změnit“, položky v řádcích s přetažením za úchyt (i šipkami z klávesnice) a místem pro puštění, „Z ceníku“ s tarify vizitky z `lib/plans` (Start 349, Růst 549, Náskok 749, popis s `{obdobi}`), přilepený souhrn s navy „K úhradě“, splatnost jako přepínač 7 / 14 / 30 dní nebo Datum.
- **Backlog** (`tickets-page-client.tsx`, `backlog-board.tsx`): věta pod nadpisem, přepínač Nástěnka / Seznam, filtry přes `FilterSelect` (s hodnotou), sloupce `--column` se zaoblením 20, čtverečkem barvy stavu, počtem a „+“, karta s typem (a vysokou prioritou) v paletě stavů, avatar řešitele navy s mint iniciálami, při tažení náklon 2° se stínem a místo „Pusť sem“. Opravena hydratační chyba dnd-kitu (pevné `id` u `DndContext`).
- **Kalendář** (`calendar-page-client.tsx`, `calendar-event.tsx`): barvy podle README (mint follow-upy, odpovědi a podklady; navy fakturace; jantar splatnosti, domény, akce a platby; červená po termínu, šedá hotovo), dnešek navy čtverec s mint číslem, vpravo vybraný den, Po termínu, Příštích dní a Legenda.
- **Dashboard** (`dashboard-client.tsx`, `today-card.tsx`): pozdrav s ruční poznámkou „nic nehoří“ (Caveat, jen když není nic k vyřízení), akce Oslovení / Klient / Úkol + primární Nová faktura, KPI (Vystaveno se změnou proti minulému měsíci, Zaplaceno, Aktivní klienti, K oslovení dnes mint jen když > 0), Na dnešek s týdnem a akcí u položky, Měsíční příjem (sloupce za 6 měsíců), Obchod podle stavu. Pod tím zůstaly Peníze, Klienti a Provoz v nové kartě.
- Nový token `--column` (sloupce nástěnky), písmo `--font-hand` (Caveat, bez přednačtení), `SegmentedControl` ve `filter-bar.tsx`.

### Co z předlohy chybí v datech (vynecháno)

- **Detail klienta, „Návštěvy vizitky“:** CRM návštěvy nemá. Zdroj by byl GA4 vizitky (HUB už statistiky z GA4 tahá), dalo by se převzít přes stejné API. Místo toho KPI Služby.
- **Detail oslovení, tip Pixely:** skutečný tip nemáme, karta vynechána. Zdroj by mohla být jednoduchá pravidla (např. otevřel e-mail 3×, neodpověděl → zavolej).
- **Detail oslovení, „Odložit“:** akce neexistuje (posunout follow-up jde přes Zapsat kontakt). Na jejím místě Uvolnit kontakt.
- **Detail oslovení, „@ zmíní kolegu“:** zmínky v poznámkách nejsou, v nápovědě pole jen „Enter uloží“.
- **Měsíční příjem, „MRR“:** historie MRR se neukládá. Graf ukazuje přijaté platby po měsících (z faktur). MRR dnes je v kartě Peníze.
- **Dashboard, „Schůzka“ a čas u položek:** schůzky z Google Kalendáře se do CRM nečtou (kalendář je jen export), události mají den bez času.
- **Nová faktura:** „Poslat e-mailem s QR platbou“ při vystavení API neumí (posílá se z detailu faktury), „neplátce DPH“ pod částkou vynecháno. Tlačítka Vystavit / Uložit koncept jsou v přilepeném souhrnu, ne v hlavičce (formulář se používá i v okně a pro úpravu).
- **Backlog, termín u karty:** tickety termín nemají, karta ukazuje datum založení. Filtr „Můj“ = Řešitel.
- **Kalendář, přepínač Týden / Měsíc a „Google Kalendář: připojeno“:** týdenní pohled není (na mobilu je den s týdenním pásem), Google Kalendář je export přes odkaz, tlačítko zůstalo „Google Kalendář a souhrn“.
- **Dashboard, vývoj za 12 měsíců (malé dlaždice):** nahrazen grafem Měsíční příjem a KPI. Kdybys dlaždice chtěl zpátky, komponenta `trend-tiles.tsx` zůstala.

## Fáze 4: překryvné vrstvy a dokončení (2. 12. 2026, schváleno 3. 12.)

- **⌘K** (`command-search.tsx`, `/api/search`): okno 560 px, výsledky napříč klienty, oslovením, fakturami (číslo i bez pomlčky, jméno klienta, nejnovější první, max. 3), doménami a tickety. Typ ukazuje ikona, pod názvem „typ · detail“ (u faktury klient, částka a stav, u domény obnova). Po načtení je vybraný první výsledek. Pod výsledky vždy Akce (Nová faktura, Nový klient, Nové oslovení) se zkratkami, bez dotazu i stránky z menu. Po zavření se dotaz smaže. Faktury a domény jen admin a member.
- **Klávesové zkratky** (`lib/hotkeys.ts`, `app-topbar.tsx`, `ui/table.tsx`): ⌘K / Ctrl K, v tabulce J/K pohyb (řádek dostane mint proužek vlevo), Enter detail, X výběr, mezerník rychlý náhled, Esc zavře okno nebo panel, N primární akce stránky (tlačítko v hlavičce s `data-page-actions`). Rychlé akce z ⌘K jsou **Shift + F / K / O**: samotné K je podle README pohyb v tabulce. Jednopísmenné zkratky mlčí v polích a při otevřeném okně. Nápověda zkratek pod tabulkami Oslovení, Klientů, Fakturace, Moje fakturace a Podkladů (`TableKeysHint`).
- **Rychlý náhled** (`quick-preview.tsx`): panel 440 px zprava pro Oslovení a Klienty, otevře ho klik na jméno nebo mezerník na řádku. Údaje (e-mail a telefon s kopírováním), akce Napsat e-mail, Zavolat, Demo vizitka / Faktura a primární Otevřít detail. Klik na zbytek řádku dál otevírá detail.
- **Toast** (`ui/sonner.tsx`): navy vpravo dole, mint čtvereček s fajfkou (chyba červený, varování jantarový), 5 s, akce mint textem. U archivace (oslovení, ticket, instance, zakázka, hromadná lišta) je akce „Vrátit“ (dřív „Vrátit zpět“) a toast drží 5 s (dřív 8).
- **Formulář v okně** (`form-modal.tsx`, `form-actions.tsx`, `ui/dialog.tsx`): okno 520 px se zaoblením 24, nadpis Bricolage, patička přes celou šířku na `#FAFBFB` se Zrušit (obrys) a primární akcí vpravo, objeví se a zvětší z 0,98. Chyby se ukážou hned po opuštění pole (`mode: "onTouched"` ve všech formulářích se zod) a pole s chybou má červený okraj (`aria-invalid`). Formulář oslovení validaci neměl: přidáno povinné jméno a kontrola e-mailu („Doplň doménu, např. .cz“), komponenta `ui/field-error.tsx`.
- **Prázdné stavy** (`empty-state.tsx`): mřížka 3 × 3 s prázdným středem a mint pixelem, který vyskočí, nadpis, věta a první krok. Použito v Doménách, Podkladech (Nové), Zpětné vazbě z webu, Archivu, Promo kódech, Aktivitě (filtr bez výsledků) a na nové stránce 404 (`app/not-found.tsx`, `app/(app)/not-found.tsx`; dřív černý text na tmavém pozadí).
- **Tmavý režim a přístupnost:** prošel jsem všechny stránky z menu ve světlém i tmavém režimu. axe-core 4.10 (WCAG 2.1 A + AA) je bez nálezů na: Dashboard, Kalendář, Aktivita, Oslovení + detail, Email marketing, Klienti + detail, Podklady, Zpětná vazba, Backlog, Domény, Fakturace + detail + nová, Náklady, Moje fakturace (404), Nastavení + Uživatelé, Fakturační údaje, Promo kódy, Archiv, Profil, a s otevřeným ⌘K i náhledem. Opravy:
  - `--muted-foreground` světle `#656C79` místo `#6B7280` (README): šedý text na ploše `#F4F7F6` měl 4,48:1, teď 4,9:1. Stejně popisky sekcí v menu, verze a placeholder hledání (dřív 2,1 až 3,1:1). Šedé texty s průhledností (`/70`, `/80`) jsou plné.
  - Dashboard: řádky přehledu jsou platný seznam (`dt`/`dd` přímo v řádku, odkaz roztažený přes řádek).
  - Backlog: menu „Přesunout“ leží vedle přetahovatelné karty, ne v ní (tlačítko v tlačítku). Datum na kartě se nezalamuje.
  - Popisky u výběrů bez textu: Odběratel (faktura), Kategorie (oslovení), Obchodní vlastník (klient), Role (Uživatelé), Typ a zaškrtávátka (Archiv), Vzhled a výchozí stránka a e-mail (Profil).
  - Boční panel: na obrazovce nižší než 940 px se mřížka v rohu skryje (ležela pod položkami menu).

### Odchylky a co zbývá

- **Toast s „Vrátit“** jsem na screenshotu ukázal na kopírování e-mailu, ne na archivaci: archivace by zapsala do Firestore. Vzhled i umístění akce jsou stejné.
- **Zkratky F / K / O** jsou se Shiftem (viz výše).
- **Domény** nemají detail, proto jejich tabulka zkratky J/K/Enter nemá. Řádek domény dál jen odkazuje na web.
- **Nastavení** jako karty z `CorePrazdne` už bylo; Kalendář a E-maily z předlohy jako samostatné karty Nastavení nejsou (jsou v Kalendáři a Email marketingu).
- **Hotovo, bod 6** (screenshoty v `spec/design/core/hotovo/`, záznam v CHANGELOGu): screenshoty fáze 4 jsem nakopíroval do `spec/design/core/hotovo/faze-4/` (složka `spec/design/` se necommituje). CHANGELOG vzniká z `[changelog]` commitů.

### Kontrola „Hotovo, když“ (3. 12. 2026)

- **Bod 1, staré barvy:** zůstalo 45 tříd z palety Tailwindu (jantarové výstrahy, zelené a červené texty, štítky ticketů, kód v chatu, avatar v Profilu). Barvy stavů jsou teď i jako třídy Tailwindu (`bg-st-yellow-bg`, `text-st-yellow-fg`, `border-st-yellow-dot/50`, stejně green, red, blue, mint, gray) a všechna místa je používají, včetně tmavého režimu bez `dark:` výjimek. Kód v chatu je navy, avatar uživatele bez fotky má iniciály na mint-soft jako v tabulkách. Saira ani Geist nikde nejsou.
- Výjimky: náhledy e-mailů mají pozadí `#F1F5F9`, protože je to barva samotného e-mailu. Hex odstíny navy (`#1F2A3F`, `#16213A`) jsou z README.
- **Bod 4, omezení pohybu:** `prefers-reduced-motion` vypíná animace v `globals.css`.
- Ověřeno: tsc, eslint, `next build --webpack` a vygenerované CSS. V prohlížeči ne, dev server neběžel.

### Závěrečné drobnosti po schválení (3. 12. 2026)

- **Dashboard:** KPI a karty nastupovaly se zpožděním (`animate-rise`, krok 70 ms). Během hydratace se časovače animací zasekly, takže byla chvíli vidět jen část KPI. Dashboard teď přichází po skeletonu celý najednou, bez nástupní animace.
- **Tmavý režim, Měsíční příjem:** sloupce jsou `#8FA0B5` (`--muted-foreground` v tmavém režimu) místo `#24324B`, poslední měsíc dál mint.
- **Formulář oslovení:** „Vyplň jméno“ se ukáže až po odeslání nebo po prvním psaní, ne po přesunu fokusu z automaticky zaměřeného pole. Špatný e-mail dál po opuštění pole.
- Formuláře s react-hook-form (`mode: "onTouched"`) ukazují chybu prázdného povinného pole po opuštění pole. Změna na stejné chování jako u oslovení je otevřená.
