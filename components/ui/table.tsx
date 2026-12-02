"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { cn } from "@/lib/utils"
import { plainKey } from "@/lib/hotkeys"

/**
 * Prvky uvnitř řádku, na které klik NESMÍ spustit navigaci řádku
 * (tlačítka, odkazy, formulářová pole, checkboxy, menu). Díky tomu není
 * potřeba ruční `stopPropagation` na vnořených akcích.
 */
const ROW_INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, [role="checkbox"], [role="menuitem"], [role="menu"], [data-no-row-nav]'

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm tabular-nums", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("bg-table-head [&_tr]:border-b [&_tr]:hover:bg-transparent", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({
  className,
  href,
  onRowClick,
  onClick,
  onKeyDown,
  ...props
}: React.ComponentProps<"tr"> & {
  /** Když je vyplněné, klik na řádek přejde na tuto interní cestu (detail). */
  href?: string
  /** Alternativa k href — vlastní akce na klik řádku (např. otevření detailu v Sheetu). */
  onRowClick?: () => void
}) {
  const router = useRouter()
  const clickable = !!href || !!onRowClick

  function activate(target: EventTarget | null) {
    // Klik na vnořený interaktivní prvek řeší on sám — řádek neaktivujeme.
    if (target instanceof Element && target.closest(ROW_INTERACTIVE_SELECTOR)) return
    // Když uživatel označuje text v řádku, nenavigujeme.
    if (typeof window !== "undefined" && window.getSelection()?.toString()) return
    if (onRowClick) onRowClick()
    else if (href) router.push(href)
  }

  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-[color-mix(in_oklab,var(--border)_65%,transparent)] transition-colors duration-150 hover:bg-hover has-aria-expanded:bg-hover data-[state=selected]:bg-mint-soft",
        clickable && "cursor-pointer",
        // Řádek vybraný klávesami J/K: mint proužek vlevo a podklad jako při najetí.
        "outline-none focus-visible:bg-hover focus-visible:shadow-[inset_3px_0_0_var(--mint)]",
        className
      )}
      tabIndex={clickable ? -1 : undefined}
      onClick={(e) => {
        onClick?.(e)
        if (clickable && !e.defaultPrevented) activate(e.target)
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        // Enter na řádku (po J/K) otevře detail.
        if (clickable && e.key === "Enter" && e.target === e.currentTarget) {
          e.preventDefault()
          activate(e.target)
        }
      }}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-3 text-left align-middle text-xs font-bold first:pl-5 last:pr-5 whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "h-[52px] px-3 py-2 align-middle whitespace-nowrap first:pl-5 last:pr-5 [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

/**
 * Obal tabulky na desktopu: karta se zaoblením 20 (README, Tabulka).
 * Na mobilu se místo tabulky ukazují karty (`EntityCardList`), proto `hidden md:block`.
 */
function TableShell({ className, ...props }: React.ComponentProps<"div">) {
  const ref = React.useRef<HTMLDivElement>(null)
  useTableKeys(ref)
  return (
    <div
      ref={ref}
      data-slot="table-shell"
      className={cn("hidden overflow-hidden rounded-2xl border bg-card md:block", className)}
      {...props}
    />
  )
}

/**
 * Klávesy v tabulce (README, bod 5): J/K pohyb po řádcích, Enter detail,
 * X vybere řádek, mezerník rychlý náhled. Platí pro první viditelnou tabulku
 * na stránce, nebo pro tu, ve které je fokus.
 */
function useTableKeys(ref: React.RefObject<HTMLDivElement | null>) {
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const shell = ref.current
      if (!shell || !shell.offsetParent || e.shiftKey || !plainKey(e)) return
      const active = document.activeElement
      const focusedRow = active instanceof HTMLElement ? active.closest<HTMLElement>("tr[data-slot=table-row]") : null
      const mine = focusedRow ? shell.contains(focusedRow) : firstVisibleShell() === shell
      if (!mine) return
      const rows = [...shell.querySelectorAll<HTMLElement>("tbody tr[data-slot=table-row][tabindex]")]
      if (rows.length === 0) return
      const index = focusedRow ? rows.indexOf(focusedRow) : -1
      const key = e.key.toLowerCase()
      if (key === "j" || key === "k") {
        e.preventDefault()
        const next = key === "j" ? Math.min(index + 1, rows.length - 1) : Math.max(index - 1, 0)
        rows[next].focus()
        rows[next].scrollIntoView({ block: "nearest" })
        return
      }
      if (index === -1) return
      if (key === "x") {
        const box = rows[index].querySelector<HTMLElement>("[role=checkbox]")
        if (box) {
          e.preventDefault()
          box.click()
          rows[index].focus()
        }
      } else if (e.key === " ") {
        const preview = rows[index].querySelector<HTMLElement>("[data-quick-preview]")
        if (preview) {
          e.preventDefault()
          preview.click()
        }
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [ref])
}

function firstVisibleShell(): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>("[data-slot=table-shell]")].find((el) => el.offsetParent)
}

/** Nápověda zkratek pod tabulkou (README, Tabulka). */
function TableKeysHint({ select, preview }: { select?: boolean; preview?: boolean }) {
  const kbd = "rounded-[5px] border bg-card px-1 font-sans text-[11px] font-bold"
  return (
    <span className="hidden items-center gap-1.5 md:inline-flex">
      Klávesy: <kbd className={kbd}>J</kbd>/<kbd className={kbd}>K</kbd> pohyb, <kbd className={kbd}>Enter</kbd> detail
      {select && <>, <kbd className={kbd}>X</kbd> výběr</>}
      {preview && <>, <kbd className={kbd}>mezerník</kbd> náhled</>}
    </span>
  )
}

/** Pod tabulkou: „Zobrazeno X z Y“ vlevo, vpravo volitelná nápověda. */
function TableSummary({
  shown,
  total,
  children,
  className,
}: {
  shown: number
  total: number
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 px-1 text-[13px] text-muted-foreground tabular-nums", className)}>
      <span>Zobrazeno {shown} z {total}</span>
      {children}
    </div>
  )
}

export {
  Table,
  TableKeysHint,
  TableShell,
  TableSummary,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
