/**
 * Klávesové zkratky (README, bod 5). Jednopísmenné zkratky platí jen mimo
 * pole formuláře a bez otevřeného okna, aby nepřepisovaly psaní.
 */

/** Píše uživatel do pole (input, textarea, select, contenteditable)? */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const type = (target as HTMLInputElement).type;
  return !["checkbox", "radio", "button", "submit", "reset"].includes(type);
}

/** Je otevřené okno, panel nebo menu? Pak zkratky stránky mlčí. */
export function overlayOpen(): boolean {
  return !!document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]');
}

/** Jednopísmenná zkratka smí zareagovat (bez Ctrl/⌘/Alt, mimo pole, bez okna). */
export function plainKey(e: KeyboardEvent): boolean {
  return !e.metaKey && !e.ctrlKey && !e.altKey && !e.defaultPrevented && !isTypingTarget(e.target) && !overlayOpen();
}

/** Rychlé akce z ⌘K: Shift + písmeno odkudkoli (K samotné je pohyb v tabulce). */
export const QUICK_ACTIONS = [
  { key: "F", label: "Nová faktura", href: "/invoices/new", finance: true },
  { key: "K", label: "Nový klient", href: "/clients/new", finance: false },
  { key: "O", label: "Nové oslovení", href: "/prospects/new", finance: false },
] as const;
