# SPX Core: design systém a UI vzory

Verze 1, 2. 12. 2026. Předloha je na plátně (řada „SPX Core (CRM): redesign“) a tady v `spec/design/core/` jako `.dc.html` (přesné míry) a `.png`.

Core patří do stejné rodiny jako HUB a web solopixel.cz: Bricolage Grotesque + Figtree, navy, mint jako signál a mřížka 3 × 3 z loga. Rozdíl: **CRM je pracovní nástroj.** Má bílý boční panel (HUB tmavý), víc dat na obrazovce, klávesové zkratky a jen decentní pohyb.

**Obsah a funkce zůstávají.** Mění se vzhled, rozložení a pár vzorů ovládání:
- ⌘K,
- hromadné akce,
- rychlý náhled,
- toast s „Vrátit“.

Data v předloze jsou ukázková (Jana Malá, Petr Dvořák…).

## Obrazovky v předloze

| Soubor | Obrazovka | Na čem stojí |
|---|---|---|
| `CorePrincipy` | Design systém a vzory | barvy, písmo, prvky, pravidla, živé ukázky pohybu |
| `CoreDashboard` | Dashboard | KPI, Na dnešek s týdnem, MRR graf, obchod podle stavu |
| `CoreOsloveni` | Oslovení | tabulka, filtry, výběr řádků a lišta hromadných akcí |
| `CoreOsloveniDetail` | Detail oslovení | průběh stavů, aktivita s poznámkou, „Další krok“, tip Pixely |
| `CoreKlient` | Detail klienta | hlavička, KPI, záložky, předplatné, poslední faktury |
| `CoreFakturace` | Fakturace | KPI (po splatnosti zvýrazněné), čipy stavů, tabulka |
| `CoreFakturaNova` | Nová faktura | odběratel, položky s přetažením, přilepený souhrn |
| `CoreBacklog` | Backlog | sloupce, karta při přetahování, místo „Pusť sem“ |
| `CoreKalendar` | Kalendář | měsíc, barvy událostí, panel Dnes |
| `CoreAktivita` | Aktivita | časová osa po dnech, filtry typů |
| `CoreNaklady` | Náklady | KPI, prstencový graf, tabulka služeb |
| `CoreOverlays` | ⌘K, formulář v okně, toast | překryvné vrstvy |
| `CorePrazdne` | Prázdné stavy a Nastavení | ilustrace mřížkou, první krok |
| `CoreTmava` | Tmavý režim | dashboard v tmavém režimu |

Stránky, které v předloze nejsou, se dělají stejnými vzory:
- **E-mail marketing:** KPI + tabulka kampaní.
- **Klienti:** jako Oslovení.
- **Podklady, Zpětná vazba:** tabulka + prázdný stav.
- **Domény:** KPI + čipy + tabulka.
- **Moje vizitky, Moje fakturace:** jako Klienti a Fakturace.
- **Profil:** formulář v kartě.

## 1. Tokeny

Úprava `app/globals.css`. Názvy shadcn proměnných zůstávají, mění se hodnoty.

| Token | Světlý | Tmavý | Kde |
|---|---|---|---|
| `--background` (plocha) | `#F4F7F6` | `#0A0F1C` | pozadí stránky |
| `--card` | `#FFFFFF` | `#111A2B` | karty, tabulky, okna |
| `--border` | `#E7ECEA` | `#1F2A3F` | okraje karet, řádky |
| `--foreground` | `#1F2937` (břidlicová) | `#F1F4F8` | text |
| `--muted-foreground` | `#5B6472` | `#8FA0B5` | popisky |
| `--primary` | `#7DD8CB` (světlá teal) | `#5EEAD4` | primární tlačítko, vybraný čip |
| `--primary-foreground` | `#0B3B37` | `#0B1121` | |
| `--check` | `#0F766E` | `#5EEAD4` | zaškrtávátko |
| `--sidebar-primary` | `#E3F6F1` (text `#0F5E58`) | `#FFFFFF` | aktivní položka menu |
| `--emph` / `--emph-foreground` | `#7DD8CB` / `#0B3B37` | `#0B1121` / `#FFFFFF` | odznaky, dnešek, avatar, události, štítek Core |
| `--float` | `#134E4A` | `#0B1121` | toast, lišta hromadných akcí, souhrn faktury |
| `--mint` (nový) | `#5EEAD4` | `#5EEAD4` | signál: nové, vybrané, „tady je potřeba něco udělat“ |
| `--mint-soft` (nový) | `#EAF8F4` | `rgba(94,234,212,.12)` | vybraný řádek, ikony v kartách |
| `--teal` (nový) | `#0F766E` | `#5EEAD4` | odkazy, růst ↗ |
| `--beige` (nový) | `#ECEAE4` | `#1B2335` | tipy, Pixela |
| `--ring` | `#5EEAD4` | `#5EEAD4` | fokus: 2 px mint + 4 px mint 35 % |
| `--sidebar` | `#FFFFFF` | `#0B1121` | boční panel |

**Písmo:**
- Nadpisy jsou `Bricolage Grotesque` 800 (místo Sairy), text `Figtree` (místo Geist).
- Čísla mají vždy `font-variant-numeric: tabular-nums`.
- Ruční poznámka `Caveat` se používá nejvýš jednou na stránku (jen dashboard).

| Styl | Velikost |
|---|---|
| Nadpis stránky | 32 / 1.05, −1 px |
| Nadpis karty | 18 |
| Velké číslo (KPI) | 30, Bricolage 800 |
| Text a tabulky | 14 |
| Popisky | 12–13 |
| Hlavička tabulky | 12 / 700 |

**Zaoblení:**

| Prvek | Poloměr |
|---|---|
| Karta, tabulka | 20 |
| Okno | 24 |
| Pole, výběr | 12–14 |
| Pilulka stavu | 8 |
| Tlačítka, čipy | plně zaoblené |
| Avatar | 10 |

**Rozestupy:**
- mřížka 4 px,
- karty od sebe 14–16 px,
- vnitřek karty 20 px,
- obsah stránky 32 px od okraje.

## 2. Rozvržení

- **Boční panel 248 px, bílý:**
  - logo navy + štítek „Core“ (navy s mint textem),
  - skupiny Přehled / Obchod / Provoz / Finance + Nastavení,
  - aktivní položka je navy pilulka s mint čtverečkem vpravo,
  - počty jsou v mint-soft odznaku,
  - dole uživatel.
  - Pod 1024 px se panel sbalí na ikony, na mobilu jde do vysouvacího menu.
- **Horní lišta 68 px, přilepená:**
  - mírně průhledná s rozmazáním,
  - vlevo ⌘K hledání (440 px),
  - vpravo Obnovit, Tmavý režim, Upozornění (mint tečka = nové).
- **Hlavička stránky:**
  - nadpis, jedna věta pod ním (co tu je a proč),
  - vpravo akce: sekundární tlačítka + **jedno** primární.
- **Detail:** obsah vlevo, vpravo panel 380 px (údaje, další krok, tip).

## 3. Komponenty

**Tlačítka**

| Varianta | Vzhled | Kdy |
|---|---|---|
| Primární | navy, plně zaoblené, vlevo mint čtvereček s ikonou | hlavní akce stránky, jen jedno na stránce |
| Akce v kartě | mint výplň, navy text | hlavní krok v kartě („Zapsat kontakt“) |
| Sekundární | bílé, okraj 1,5 px `#D5DCD9`, při najetí navy okraj | ostatní akce |
| Ikonové | 38 px, bez okraje, při najetí bílé pozadí | |

**Filtry** (jedna řada nad tabulkou):
- **čipy** pro hlavní pohledy s počty („Moji 37“), aktivní čip je navy, počet mint,
- **hledání** 260 px,
- **výběry** pro další filtry. Výběr s aktivním filtrem má navy okraj a v textu hodnotu („Stav: Reaguje, Nový“),
- vpravo **přepínač** pohledu (seznam / nástěnka).

**Stavy (StatusBadge):**
- Pilulka 8 px se čtverečkem.
- Jedna paleta pro celé CRM: stejná barva znamená totéž všude.
- Do `lib/status.ts` přidej k `StatusColor` tóny `mint` a `navy`.

| Tón | Barvy | Použití (dnešní stavy) |
|---|---|---|
| `blue` → indigo | `#EEF2FF` / `#3730A3`, čtvereček `#6366F1` | Nový, Vystaveno, Úkoly, Změna |
| `yellow` | `#FEF6E4` / `#92600E`, `#F2B544` | Osloven, Čekání na klienta, Onboarding, Zkušební |
| `mint` (nový) | `#EAF8F4` / `#0F766E`, `#5EEAD4` | Reaguje, Nápad |
| `navy` (nový) | `#0B1121` / bílá, `#5EEAD4` | Klient (převedený) |
| `green` | `#E7F6EC` / `#166534`, `#22C55E` | Zaplaceno, Aktivní, Hotovo, Živá |
| `red` | `#FFF1F1` / `#B42318`, `#F97066` | Po splatnosti, Nedostupný, Bug, Odešlý |
| `gray` | `#F1F3F2` / `#4B5563`, `#9AA5AE` | Koncept, Nemá zájem, Stornováno, Pozastavený |

**KPI karta:**
- bílá karta, ikona + popisek, velké číslo, pod ním změna (↗ teal / ↘ oranžová) nebo věta,
- **nejvýš jedna mint KPI na obrazovku**, a jen když chce akci („K oslovení dnes 7“),
- KPI s problémem (po splatnosti) má světle červený podklad.

**Tabulka** (TanStack, `components/ui/table.tsx`):
- obal: karta se zaoblením 20 a hlavička `#FAFBFB`,
- řádek 44–52 px, při najetí `#F7FAF9`, vybraný mint-soft,
- první sloupec: zaškrtávátko, potom avatar (iniciály) + jméno tučně + firma šedě,
- čísla zarovnaná vpravo, tabulární,
- akce řádku `⋯` vpravo,
- řazení šipkou v hlavičce,
- pod tabulkou „Zobrazeno X z Y“ a nápověda zkratek.

**Hromadné akce:**
- po výběru řádků vyjede dole uprostřed navy lišta: „N vybraných“ + akce (Změnit stav, Přiřadit, Archivovat) + zavřít,
- nahrazuje dnešní `bulk-archive-bar`.

**Detail:**
- **hlavička:** avatar 64, jméno 28, stav, kontakty jako čipy, akce vpravo,
- pod ní **KPI** (4) a **záložky** s počty (podtržení navy).
- **Průběh** (Oslovení): pruh stavů Nový → Osloven → Reaguje → Klient, aktuální stav mint.

**Aktivita:**
- časová osa s čtverečky (mint = důležité, navy = změna stavu, prázdný = systém),
- nahoře pole na poznámku (Enter uloží),
- přepínač Vše / Poznámky / E-maily.

**Okno, panel, toast, ⌘K**

| Vzor | Popis |
|---|---|
| Formulář v okně (`form-modal`) | 520 px, nadpis + zavřít, pole pod sebou, patička s akcemi na `#FAFBFB`. Chyba hned pod polem červeně, úspěch (ARES) teal. Fokus = mint záře. |
| Rychlý náhled (`sheet`) | 440 px zprava pro kontakt z tabulky (mezerník nebo klik na jméno). Údaje + hlavní akce, Esc zavře. |
| Toast (`sonner`) | Navy dole vpravo, mint čtvereček s fajfkou, 5 s. U archivace a mazání „Vrátit“. |
| ⌘K (`command-search`) | 560 px. Výsledky napříč klienty, oslovením, fakturami a doménami (typ ikonou), pod nimi akce se zkratkami (F faktura, K klient, O oslovení). |

**Prázdný stav:**
- ilustrace je mřížka 3 × 3 s prázdným středem a mint pixelem, který vyskočí,
- pod ní nadpis, jedna věta, co tu bude, a tlačítko, jak začít,
- nahrazuje „Žádná data“ v `empty-state.tsx`.

**Nástěnka (Backlog):**
- sloupce `#EEF2F0` se zaoblením 20, nahoře čtvereček barvy stavu + počet + „+“,
- karta: typ, název, klient, termín, avatar řešitele,
- při přetahování se karta nakloní o 2° a zvedne, místo pro puštění je čárkované s mint podkladem.

**Kalendář:**
- měsíc v kartě, dnešek je navy čtverec s mint číslem,
- události jsou pilulky ve třech barvách: mint schůzky a follow-upy, navy fakturace, jantar splatnosti a domény,
- vpravo panel Dnes a legenda.

## 4. Pohyb

Decentní, krátký, jen tam, kde vysvětluje změnu. Při `prefers-reduced-motion` vše vypnout.

| Kde | Co | Délka |
|---|---|---|
| Načtení stránky | hlavička a karty se zvednou o 6 px a objeví, 40 ms po sobě. Jen při prvním načtení, ne při filtrování | 320 ms |
| Graf | sloupce vyrostou zdola, 50 ms po sobě | 400 ms |
| Načítání | skeleton s jemným leskem ve tvaru výsledku (`skeleton.tsx`), žádné spinnery v obsahu | |
| Změna stavu | pilulka krátce poskočí (scale 1,15), čtvereček se pootočí o 8° | 300 ms |
| Primární tlačítko | při najetí mint čtvereček vyskočí jako pixel v logu (posun 2 / −3 px, rotace 7°) | 200 ms |
| Najetí na řádek nebo kartu | změna pozadí, karta na nástěnce o 2 px výš | 150 ms |
| Panel zprava, okno | panel vyjede zprava, okno se objeví a zvětší z 0,98 | 350 / 200 ms |
| Toast | vyjede zespodu, po 5 s zmizí | 250 ms |
| Přetahování | náklon 2°, stín, místo pro puštění se zvýrazní | 200 ms |

Křivka `cubic-bezier(.2,.9,.3,1)`. Animuj jen `transform` a `opacity`. Bez knihovny, stačí CSS (Tailwind `animate-*` + `@keyframes` v `globals.css`).

## 5. Klávesnice

| Zkratka | Akce |
|---|---|
| ⌘K / Ctrl+K | hledání a příkazy |
| J / K | pohyb v tabulce |
| Enter | otevře detail |
| X | vybere řádek |
| Mezerník | rychlý náhled |
| Esc | zavře okno nebo panel |
| N | primární akce stránky (nová faktura, nový kontakt…) |

Zkratky ukaž v nápovědě pod tabulkou a v ⌘K.

## 6. Přístupnost

- Kontrast textu aspoň 4,5:1. Mint `#5EEAD4` se nepoužívá jako barva textu na bílé, jen jako plocha nebo čtvereček.
- Fokus je vždy viditelný (mint záře).
- Stav nikdy jen barvou: pilulka má vždy text.
- Ikonová tlačítka mají `aria-label`.

## 7. Co nedělat

- Víc primárních tlačítek nebo víc mint KPI na jedné obrazovce.
- Velká písmena v popiscích, monospace na čísla, stíny pod každou kartou.
- Spinnery přes celou stránku.
- Animace při každém filtrování.
- Nové barvy stavů mimo paletu výše.
