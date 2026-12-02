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
