# Zadání: nové logo SoloPixel v CORE (tmavé logo na světlém)

Zadal: Lukáš, 26. 11. 2026 („Chci, aby měl hub světlé logo a tmavé pozadí a core naopak, abych to na mobilu jako PWA lépe identifikoval pohledem.“)

**Nové logo:**
- 3×3 **zaoblené** čtverečky, prázdný střed,
- pravý horní mint `#5EEAD4` je vyskočený nahoru doprava a pootočený o 4°.

Staré logo (ostré čtverce, mint roh v řadě) a dnešní mint dlaždice ve faviconu končí.

**Rozlišení aplikací na ploše telefonu:**
- **CORE:** navy logo na bílé.
- **HUB:** bílé logo na navy.

Všechny podklady jsou hotové v `spec/design/logo/`. Náhled: `spec/design/logo/nahled-hub-core.png` (vpravo CORE).

## 1. Komponenta loga

Nahraď obsah `components/pixel-logo.tsx` souborem `spec/design/logo/pixel-logo.tsx`.
- API zůstává stejné (`className`, `spin`), barva přes `currentColor`. V `app-sidebar`, `app-topbar` a `(app)/loading` se nic nemění: ve světlém režimu je logo navy, v tmavém bílé.
- `viewBox` je nově `-1 -2.5 33 33`, aby se vyskočený pixel neořízl.

## 2. Ikony aplikace (PWA, favicon, iOS)

| Ze `spec/design/logo/` | Kam |
|---|---|
| `icon.svg` | `app/icon.svg` (favicon: bílá zaoblená dlaždice s jemným šedým okrajem a navy logem) |
| `apple-icon-180.png` | `public/icons/apple-icon-180.png` |
| `icon-192.png` | `public/icons/icon-192.png` |
| `icon-512.png` | `public/icons/icon-512.png` |
| `maskable-512.png` | **nový** `public/icons/maskable-512.png` |

- **`app/manifest.ts`:**
  - `background_color` a `theme_color` změň na `#FFFFFF`, aby úvodní obrazovka PWA byla světlá jako ikona,
  - položka `purpose: "maskable"` ať ukazuje na `/icons/maskable-512.png` (dnes používá `icon-512.png`, logo by se v kruhu ořízlo).
- `scripts/generate-icons.mjs` kreslí staré logo. Smaž ho, nebo ho uprav na nové, a nesmí přepsat nové ikony.
- `viewport.themeColor` v `app/layout.tsx` nech podle režimu (světlý `#ffffff`, tmavý navy), jen sjednoť navy na `#0B1121`.

## 3. Service worker

`public/sw.js` kešuje `/icons/` a používá `icon-192.png` pro notifikace. Zvyš `VERSION`.

## 4. Logo v e-mailech

Šablony v `lib/email-templates/*.ts` (7 souborů) a `scripts/seed-preview-template.ts` používají `https://solopixel.cz/images/logo/logo-line-light.svg`. To je staré logo a navíc SVG, které Gmail ani Outlook nezobrazí.

**Nahradit:**
- `https://www.solopixel.cz/images/logo/email-logo-light@2x.png`
- `width="160" height="36"` (obrázek je 320 × 72 px, tedy @2x)
- `alt="SoloPixel"`

**Pozor:**
- Soubor nahraje na web coder spx-web (zadání web-12s). Šablony přepni až po nasazení webu, jinak budou e-maily bez loga.
- Hlavička e-mailů je tmavá, proto světlá varianta. Pro případnou světlou hlavičku existuje `email-logo-navy@2x.png`.

## Hotovo, když

1. Sidebar, horní lišta na mobilu i načítání mají nové logo (světlý i tmavý režim).
2. Favicon je bílá dlaždice s navy logem.
3. Po odebrání a novém přidání na plochu je ikona bílá s navy logem a hned se odliší od HUBu.
4. Testovací e-mail (náhled šablony) ukazuje nové logo v Gmailu.
5. Záznam je v CHANGELOGu.
