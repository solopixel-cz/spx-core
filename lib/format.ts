const currencyFormatter = new Intl.NumberFormat("cs-CZ", {
  style: "currency",
  currency: "CZK",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("cs-CZ");

const dateFormatter = new Intl.DateTimeFormat("cs-CZ", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatDate(dateOrStr: Date | string | null | undefined): string {
  if (!dateOrStr) return "—";
  const date = typeof dateOrStr === "string" ? new Date(dateOrStr) : dateOrStr;
  return dateFormatter.format(date);
}

const dateTimeFormatter = new Intl.DateTimeFormat("cs-CZ", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDateTime(dateOrStr: Date | string | null | undefined): string {
  if (!dateOrStr) return "—";
  const date = typeof dateOrStr === "string" ? new Date(dateOrStr) : dateOrStr;
  return dateTimeFormatter.format(date);
}

/** Relativně k dnešku: „dnes“, „včera“, „před 3 dny“, starší jako datum. */
export function formatRelativeDay(dateOrStr: Date | string | null | undefined): string {
  if (!dateOrStr) return "—";
  const date = typeof dateOrStr === "string" ? new Date(dateOrStr) : dateOrStr;
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return "dnes";
  if (days === 1) return "včera";
  if (days < 7) return `před ${days} dny`;
  return dateFormatter.format(date);
}

const weekdayFormatter = new Intl.DateTimeFormat("cs-CZ", { weekday: "short" });
const shortDateFormatter = new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric" });
const timeFormatter = new Intl.DateTimeFormat("cs-CZ", { hour: "2-digit", minute: "2-digit" });

/**
 * Termín do budoucna (follow-up): „po termínu“, „dnes 10:00“, „zítra“, „pá“, jinak „24. 11.“.
 * `tone` říká, jak termín zvýraznit (po termínu červeně, dnes tučně).
 */
export function formatDueDay(dateOrStr: Date | string | null | undefined): {
  label: string;
  tone: "overdue" | "today" | "soon" | "later";
} | null {
  if (!dateOrStr) return null;
  const date = typeof dateOrStr === "string" ? new Date(dateOrStr) : dateOrStr;
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(date) - startOfDay(new Date())) / 86_400_000);
  const time = date.getHours() || date.getMinutes() ? ` ${timeFormatter.format(date)}` : "";
  if (days < 0) return { label: "po termínu", tone: "overdue" };
  if (days === 0) return { label: `dnes${time}`, tone: "today" };
  if (days === 1) return { label: `zítra${time}`, tone: "soon" };
  if (days < 7) return { label: `${weekdayFormatter.format(date)}${time}`, tone: "soon" };
  return { label: shortDateFormatter.format(date), tone: "later" };
}
