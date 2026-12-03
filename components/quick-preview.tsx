"use client";

import Link from "next/link";
import { ArrowRight, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { InitialsAvatar } from "@/components/name-cell";

export interface PreviewRow {
  label: string;
  value: React.ReactNode;
  /** Hodnota ke zkopírování (e-mail, telefon): u řádku je tlačítko Kopírovat. */
  copy?: string | null;
}

/**
 * Rychlý náhled kontaktu zprava (README, Okno, panel, toast, ⌘K): 440 px,
 * údaje + hlavní akce, Esc zavře. Otevírá se klikem na jméno v tabulce
 * nebo mezerníkem na řádku.
 */
export function QuickPreview({
  open,
  onOpenChange,
  name,
  sub,
  badge,
  rows,
  href,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  sub?: React.ReactNode;
  badge?: React.ReactNode;
  rows: PreviewRow[];
  /** Detail záznamu (hlavní akce „Otevřít detail“). */
  href: string;
  /** Další akce nad hlavní (sekundární tlačítka). */
  actions?: React.ReactNode;
}) {
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Zkopírováno", { description: value });
    } catch {
      toast.error("Kopírování se nepovedlo");
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="gap-0 data-[side=right]:w-full data-[side=right]:duration-350 data-[side=right]:sm:max-w-[440px]"
      >
        <header className="flex items-start gap-3.5 border-b p-5">
          <InitialsAvatar name={name} className="size-12 rounded-[14px] text-sm" />
          <div className="min-w-0 flex-1">
            <SheetTitle className="font-heading text-xl leading-tight font-extrabold tracking-[-0.5px]">{name}</SheetTitle>
            {sub && <SheetDescription className="mt-0.5 truncate">{sub}</SheetDescription>}
            {badge && <div className="mt-2 flex flex-wrap gap-1.5">{badge}</div>}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Zavřít náhled" onClick={() => onOpenChange(false)}>
            <X />
          </Button>
        </header>

        <dl className="flex-1 divide-y divide-border/65 overflow-y-auto px-5 py-1">
          {rows.map((row) => (
            <div key={row.label} className="flex min-h-11 items-center gap-3 py-2 text-sm">
              <dt className="w-28 shrink-0 text-muted-foreground">{row.label}</dt>
              <dd className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
                <span className="min-w-0 flex-1 truncate">{row.value || <span className="font-normal text-muted-foreground">—</span>}</span>
                {row.copy && (
                  <Button variant="ghost" size="icon-xs" aria-label={`Kopírovat: ${row.label}`} onClick={() => copy(row.copy!)}>
                    <Copy />
                  </Button>
                )}
              </dd>
            </div>
          ))}
        </dl>

        <footer className="flex flex-col gap-2 border-t bg-table-head p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          <Button nativeButton={false} render={<Link href={href} />} className="w-full">
            <ArrowRight />
            Otevřít detail
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            <kbd className="rounded-[6px] border bg-card px-1.5 font-sans text-[11px] font-bold">Esc</kbd> zavře náhled
          </p>
        </footer>
      </SheetContent>
    </Sheet>
  );
}
