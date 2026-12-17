# Zadání: Tým kanceláře (ředitel a jeho tým) v Core, HUBu a na webu kanceláře

Zadal: Lukáš (CEO) s HeadDesign/CTO, 17. 12. 2026. Koordinuje Lukáš, coder pomáhá v kódu: rozhodnutí mimo zadání napiš Lukášovi dřív, než je vyřešíš po svém. Nic nemerguj ani nepushuj, to dělá Lukáš.

## Proč
Kancelář finančních poradců má **ředitele** (první je Jan Čermák) a jeho **tým**. Dnes je tým ve webu kanceláře (`spx-dbw/content/cermak/site.ts`) natvrdo v kódu, takže každá změna znamená zásah do kódu a nasazení. Chceme:
- v Core přiřadit poradce s vizitkou k řediteli,
- přidat i člověka bez vizitky,
- určit pořadí,
- a na webu kanceláře se tým ukáže sám: karta z vizitky, reference, rezervace a nabídky ze Sreality podle slugu vizitky. To všechno už web umí.

## Rozhodnutí (Lukáš, 17. 12.)
1. **Jeden poradce = jeden tým.** Člen nemůže být ve dvou týmech. Ředitel nemůže být členem jiného týmu (žádné zanoření).
2. **Spravuje jen SoloPixel v Core.** Ředitel si tým v HUBu zatím neupravuje.
3. **Tým má i ředitel bez webu** (přehled pro nás, později HUB). Tým proto patří **ke klientovi-řediteli**, ne k webové instanci.

## Pořadí stavby
1. **Část A: Core** (`spx-core`): datový model, záložka „Tým kanceláře“, API.
2. **Část B: HUB** (`spx-hub`): veřejné API týmu pro web.
3. **Část C: Web kanceláře** (`spx-dbw`): načítání týmu z HUBu a revalidace.

Každá část je samostatná větev a samostatný PR. Část C začni, až budou A a B nasazené aspoň na náhledu.

---

## Část A: Core

### A1. Datový model (`clients`, doplnit do `spec/context/data-model.md`)
```ts
// na klientovi-členovi
teamLeadId?: string | null      // clientId ředitele, jehož týmu je členem; null/chybí = v žádném týmu

// na klientovi-řediteli (jeho existence = klient je ředitel kanceláře)
team?: {
  name?: string                 // název týmu na interní přehled, např. „Kancelář Hořovice“; nepovinné
  order: string[]               // pořadí zobrazení: clientId členů a id ručních členů; ředitel se do order nedává, je vždy první
  manual: Array<{               // členové bez vizitky
    id: string                  // náhodné id (nanoid), stabilní
    name: string
    role?: string
    photoUrl?: string           // Firebase Storage, veřejná URL (viz A3)
    phone?: string
    email?: string
  }>
  updatedAt: Timestamp
  updatedBy: string             // uid
}
```
Pravidla (hlídá API, ne UI):
- Člen musí mít aktivní (nearchivovanou) instanci `type: 'card'` se slugem. Bez vizitky přidat nejde, pro takové lidi jsou ruční členové.
- Člen nesmí být ředitel (`team` existuje) a nesmí mít `teamLeadId` jiného ředitele. API vrátí srozumitelnou chybu „Poradce je už v týmu kanceláře X.“
- Ředitel nesmí mít `teamLeadId`.
- `teamLeadId` u člena a `order` u ředitele se mění v jedné transakci.
- Archivace klienta-člena ho z týmu nevyřadí, ale API v části B ho nevrátí (viz B2). Archivace ředitele tým zachová a jen ho skryje.
- Zrušení týmu (smazání `team`) v jedné transakci vynuluje `teamLeadId` všem členům.

### A2. API (Core, chráněné jako ostatní `/api/clients/*`, role admin a member)
- `GET /api/clients/[id]/team`: tým ředitele. Vrací členy v pořadí: u člena s vizitkou `clientId`, jméno, slug vizitky a stav instance, u ručního jeho data.
- `PUT /api/clients/[id]/team`: uloží `name`, `order` a `manual` a nastaví nebo vynuluje `teamLeadId` přidaným a odebraným členům. Validace zod.
- `DELETE /api/clients/[id]/team`: zruší tým (viz A1).
- `POST /api/clients/[id]/team/photo`: nahrání fotky ručního člena (jpg/png/webp, max 2 MB, uložit jako webp 600×600, cesta `teams/{directorId}/{memberId}.webp`). Vrací veřejnou URL.
- Po každé úspěšné změně týmu zavolat revalidaci webu kanceláře (A5).

### A3. UI v detailu klienta
- Nová záložka **„Tým kanceláře“** v detailu klienta, vedle Instance a Předplatné.
- Klient bez týmu a bez `teamLeadId`: tlačítko „Nastavit jako ředitele kanceláře“. Vytvoří prázdný `team`.
- **Ředitel:**
  - seznam členů v pořadí, přetahováním se dá pořadí změnit (klávesnicí šipkami, přístupné),
  - u člena s vizitkou: jméno, slug, stav vizitky a odkaz na detail klienta,
  - u ručního člena: jméno, role a malá fotka,
  - akce: Odebrat z týmu, u ručního Upravit.
- **„Přidat poradce s vizitkou“:** vyhledávání v klientech. Nabízí jen klienty s aktivní vizitkou, kteří nejsou v jiném týmu ani nejsou ředitelé. Obsazené ukáže šedě s textem „v týmu X“.
- **„Přidat člena bez vizitky“:** formulář jméno, role, fotka, telefon, e-mail. Jméno je povinné.
- **„Zrušit tým“:** potvrzovací dialog, kolik členů se uvolní.
- **Člen:** na záložce jen „V týmu kanceláře: [Jméno ředitele]“ s odkazem a tlačítko „Odebrat z týmu“.
- V seznamu klientů volitelný sloupec nebo štítek „Ředitel“ a „Tým: X“. Nice to have, ne nutné.

### A4. Žádná migrace
Čermákův tým naklika Lukáš v Core ručně přes novou záložku (chce si ji vyzkoušet). Skript na převod ze `spx-dbw/content/cermak/site.ts` nedělej.

### A5. Obnova webu kanceláře po změně týmu
Stejný princip, jakým HUB obnovuje reference na vizitkách (`spx-hub/lib/card-refresh.ts` → `spx-dbc/app/api/revalidate/references`): **bez tajného klíče**. Požadavek nic nemění, jen řekne webu, ať si veřejná data o týmu znovu stáhne z HUBu.
- Ke klientovi-řediteli může patřit webová instance (`type: 'web'`, ne archivovaná). Po úspěšné změně týmu Core zavolá `POST https://{domain}/api/revalidate/team` (bez těla, timeout 4 s) až po odeslání odpovědi (`after`), uživatel na to nečeká.
- Selhání (doména ještě nesměřuje na web, starší verze bez endpointu) jen zalogovat, změnu neblokuje. Web se obnoví nejpozději do 15 min sám.
- Žádná nová env proměnná.

---

## Část B: HUB (veřejné API týmu)

### B1. `GET /api/public/team/[webInstanceId]`
- Najde webovou instanci (`type: 'web'`, ne archivovanou), jejího klienta-ředitele a jeho `team`.
- **Odpověď:**
  ```json
  {
    "lead": { "cardSlug": "cermak-jan" },
    "members": [
      { "kind": "card", "cardSlug": "kriz-jakub" },
      { "kind": "manual", "id": "…", "name": "Zuzana Beierová", "role": null, "photoUrl": null, "phone": null, "email": null }
    ]
  }
  ```
  - `lead.cardSlug` je slug vizitky ředitele, nebo `null`, když vizitku nemá.
  - Členy vrací v pořadí `order`.
- **Neposílá** jména a kontakty členů s vizitkou (web je bere z vizitky přes `spx-dbc /api/public/card`), clientId, e-maily klientů ani nic z fakturace.
- Vynechá členy, kteří mají archivovaného klienta nebo neaktivní vizitku (stav `offline` nebo archiv).
- Neznámá instance, instance bez ředitele nebo ředitel bez týmu: `{ "lead": null, "members": [] }` se stavem 200.
- Cache: `Cache-Control: no-store` jako u veřejných referencí. Web si odpověď drží sám (15 min, nebo do obnovy z A5), a kdyby ji držel i CDN, obnova po změně by se projevila až s ním. CORS není potřeba, web volá ze serveru.
- Testy: tvar odpovědi, vynechání archivovaných a že ven nejdou citlivá pole.

---

## Část C: Web kanceláře (`spx-dbw`)

### C1. Tým z HUBu
- Do konfigurace kanceláře (`content/cermak/index.ts`) přidat `hubWebInstanceId` (id webové instance z Core, dodá Lukáš).
- `lib/live/team.ts`:
  - `getTeam(site)` nejdřív načte `GET {HUB_URL}/api/public/team/{hubWebInstanceId}` (`next: { revalidate: 900, tags: ['team'] }`, timeout 3 s),
  - z odpovědi sestaví členy: ředitel první, pak `members` v pořadí,
  - členy s vizitkou doplní jako dnes přes `fetchCard`.
  - **Záloha:** když HUB neodpoví nebo vrátí prázdný tým, použije se dnešní seznam ze `site.ts`. Seznam v `site.ts` zůstává jako záloha a ve vývoji. Komentář nad ním: „Záloha, zdrojem pravdy je Tým kanceláře v Core.“
- **Slug na webu** (`Member.slug`) pro člena s vizitkou: odvodit z `cardSlug` otočením na „jmeno-prijmeni“ jako dnes, nebo rovnou použít `cardSlug`. Zachovat dnešní URL a kotvy, pokud na nich něco stojí (rezervace `?poradce=`). Zjisti a napiš, co volíš.
- Ruční členové: `photo` z `photoUrl`, jinak silueta. Kontakty, role a karta stejně jako dnes (Napsat/Zavolat).
- Reference, rezervace a Sreality se nemění, berou členy z `getTeam`, takže noví členové se v nich objeví sami.

### C2. Obnova `POST /api/revalidate/team`
Kopie vzoru `spx-dbc/app/api/revalidate/references/route.ts`: bez tajného klíče a bez těla, s rate limitem podle IP (20 za minutu). Zavolá `revalidateTag('team', { expire: 0 })` a vrátí `{ status: 'ok' }`. Nic jiného nedělá, takže zneužít jde nanejvýš k vynucení čerstvých veřejných dat.

### C3. Fotky z Firebase Storage
`next.config.ts`: do `images.remotePatterns` přidat host Firebase Storage (`firebasestorage.googleapis.com`, případně `storage.googleapis.com`), jinak `next/image` fotky ručních členů nenačte.

---

## Kontrola (pro každý PR)
- **Core:**
  - poradce přidaný do týmu nejde přidat do jiného (chyba z API, ne jen z UI),
  - zrušení týmu uvolní členy,
- **HUB:**
  - odpověď pro testovacího ředitele vrací členy s vizitkou i ruční členy v nastaveném pořadí,
  - archivovaný člen v odpovědi chybí,
  - v odpovědi nejsou e-maily klientů ani clientId.
- **Web:**
  - přidání a odebrání člena v Core se na `/tym`, `/reference` a `/rezervace` projeví do minuty (revalidace) a bez revalidace do 15 min,
  - s vypnutým HUBem web ukáže tým ze zálohy a nespadne,
  - fotka ručního člena se načte.
- Build, lint a testy v každém repu bez chyb.
