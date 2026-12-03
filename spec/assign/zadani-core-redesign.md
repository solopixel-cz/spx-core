# Zadání: SPX Core, redesign

Zadal: Lukáš, 2. 12. 2026.

Nový vzhled celého CRM ve stejné rodině jako HUB a web. **Obsah a funkce zůstávají.** Mění se vzhled, rozložení a pár vzorů ovládání (⌘K, hromadné akce, rychlý náhled, toast s „Vrátit“).

- **Design systém a vzory:** `spec/design/core/README.md`, ten je závazný.
- **Předloha:** `spec/design/core/*.dc.html` + `.png`.

Starší návrh `CrmDashboard / CrmOsloveni / CrmKlient` (25. 11.) tímto neplatí.

## Postup po fázích

Každá fáze je samostatný commit. Na konci fáze mi pošli screenshoty a já ji schválím.

**Fáze 1: základ (vše ostatní na něm stojí)**
1. **Tokeny** v `app/globals.css` podle README, bod 1, světlý i tmavý režim.
   - Písma Bricolage Grotesque + Figtree (`next/font`), Sairu a Geist odeber.
   - Nové tokeny `--mint`, `--mint-soft`, `--teal`, `--beige`.
2. **Boční panel** (`app-sidebar.tsx`): bílý, navy logo + štítek Core, navy aktivní položka s mint čtverečkem, počty v odznacích.
3. **Horní lišta** (`app-topbar.tsx`): přilepená, ⌘K hledání vlevo, ikony vpravo.
4. **Hlavička stránky** (`page-header.tsx`): nadpis 32, věta pod ním, akce vpravo, primární tlačítko s mint čtverečkem.
5. **Základní prvky** v `components/ui`:
   - button (4 varianty), card, badge/StatusBadge (paleta tónů včetně `mint` a `navy` v `lib/status.ts`),
   - input/select (fokus mint), tabs (podtržení), checkbox, skeleton.
6. **Pohyb:** `@keyframes` a utility (rise, pop, shimmer, slide-in, toast), vše vypnuté při `prefers-reduced-motion`.

**Fáze 2: seznamy**
7. **Filtry** (`filter-bar.tsx`): čipy s počty, hledání, výběry s hodnotou, přepínač pohledu.
8. **Tabulka:** obal v kartě, řádky, výběr, avatar + jméno, akce `⋯`, „Zobrazeno X z Y“.
9. **Hromadné akce:** navy lišta dole uprostřed místo `bulk-archive-bar` (Změnit stav, Přiřadit, Archivovat).
10. Přestyluj **Oslovení, Klienti, Fakturace, Domény, Podklady, Zpětná vazba, E-mail marketing, Aktivita, Náklady** podle předloh a README.

**Fáze 3: detaily a nástroje**
11. **Detail oslovení:**
    - pruh průběhu stavů,
    - aktivita s polem na poznámku a časovou osou,
    - panel vpravo s údaji a „Další krok“ (dnešní akce: Zapsat kontakt, Vytvořit klienta, Nemá zájem, Nedostupný),
    - tip Pixely na béžové kartě, jen když máme skutečný tip, jinak vynech.
12. **Detail klienta:** hlavička, KPI, záložky s počty, předplatné, poslední faktury.
13. **Nová faktura:** položky s přetažením a „Z ceníku“ (jen pokud ceník existuje), souhrn přilepený vpravo, splatnost jako přepínač.
14. **Backlog:** sloupce a karty, přetahování s náklonem a místem „Pusť sem“.
15. **Kalendář:** barvy událostí podle README, panel Dnes.
16. **Dashboard** podle `CoreDashboard`:
    - **KPI:** dnešní čtyři čísla a „K oslovení dnes“ jako mint, jen když je > 0,
    - **Na dnešek:** týden + seznam s akcí u položky,
    - **Měsíční příjem:** z existujících dat,
    - **Obchod podle stavu.**

**Fáze 4: překryvné vrstvy a dokončení**
17. **⌘K** (`command-search.tsx`): výsledky napříč typy s ikonou + akce se zkratkami.
18. **Rychlý náhled** kontaktu zprava (`sheet`).
19. **Toast** podle README, „Vrátit“ u archivace.
20. **Formuláře v okně** (`form-modal`): chyby hned u pole.
21. **Prázdné stavy:** mřížka s vyskočeným pixelem + věta + první krok (`empty-state.tsx`).
22. **Klávesové zkratky** podle README, bod 5.
23. **Tmavý režim** projdi na všech stránkách (`CoreTmava`).

## Pravidla

- Žádná nová data ani výpočty, které CRM dnes nemá. Když předloha ukazuje něco, co neexistuje (např. „Návštěvy vizitky“ v detailu klienta, „Další dávka předplatných“ ve Fakturaci), napiš mi to do `progress.md` a buď to vynech, nebo navrhni, odkud to vzít.
- Texty stavů a tlačítek zůstávají dnešní (`lib/status.ts`).
- Animace jen podle README, bod 4. Žádná knihovna navíc.
- Mobil a tablet: rozložení se nesmí rozpadnout. Boční panel se pod 1024 px sbalí, tabulky se na mobilu mění na seznam karet.

## Hotovo, když

1. Všechny stránky z menu (včetně Moje vizitky, Moje fakturace, Profil, Nastavení a podstránek) používají nové tokeny a komponenty. Nikde nezůstala Saira, Geist ani staré barvy.
2. Obrazovky z předlohy odpovídají `.png` ve světlém i tmavém režimu (1440 px).
3. Funguje ⌘K, hromadné akce, rychlý náhled, toast s „Vrátit“ a zkratky.
4. Pohyb podle README a vypne se při omezení pohybu.
5. Kontrast a fokus podle README, bod 6. axe-core bez nálezů na hlavních stránkách.
6. Screenshoty jsou v `spec/design/core/hotovo/`, průběh v `spec/plans/core-redesign/progress.md`, záznam v CHANGELOGu.
