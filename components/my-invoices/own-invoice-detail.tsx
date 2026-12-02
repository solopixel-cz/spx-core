"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Download, FileCode2, FileText, Loader2, Pencil, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { OwnInvoiceActions } from "@/components/my-invoices/own-invoice-actions";
import { formatAmount, formatInvoiceDate } from "@/components/invoices/invoice-ui";
import { invoiceStatus } from "@/lib/status";
import { invoiceLineTotal } from "@/lib/schemas/invoice";
import type { OwnInvoiceJson } from "@/lib/own-invoicing";

/** Číslo vystavené faktury s ruční úpravou na místě (VS se přepočítá z číslic). */
function InvoiceNumber({ id, number }: { id: string; number: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(number);
  const [saving, setSaving] = useState(false);

  async function save() {
    const next = value.trim();
    if (next === number) return setEditing(false);
    setSaving(true);
    try {
      const res = await fetch(`/api/my-invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "renumber", number: next }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error);
      toast.success(`Číslo změněno na ${next}`);
      setEditing(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Uložení se nezdařilo");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-1">
        <h1 className="font-heading text-2xl font-extrabold tracking-[-0.5px] tabular-nums">{number}</h1>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground"
          aria-label="Upravit číslo faktury"
          title="Upravit číslo faktury"
          onClick={() => {
            setValue(number);
            setEditing(true);
          }}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Input
        autoFocus
        aria-label="Číslo faktury"
        className="h-9 w-40 tabular-nums"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
      />
      <Button type="submit" size="icon" variant="ghost" className="h-8 w-8" aria-label="Uložit číslo" disabled={saving}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
      </Button>
      <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Zrušit" onClick={() => setEditing(false)}>
        <X className="h-4 w-4" />
      </Button>
    </form>
  );
}

/** Detail faktury z Mojí fakturace. */
export function OwnInvoiceDetail({ invoice }: { invoice: OwnInvoiceJson }) {
  const draft = invoice.status === "draft";
  const c = invoice.customer;
  const address = [c.street, [c.zip, c.city].filter(Boolean).join(" ")].filter(Boolean);
  const title = invoice.number ?? "Koncept faktury";

  return (
    <div className="space-y-6">
      <Breadcrumbs backHref="/my-invoices" items={[{ label: "Moje fakturace", href: "/my-invoices" }, { label: title }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {invoice.number ? (
              <InvoiceNumber key={invoice.number} id={invoice.id} number={invoice.number} />
            ) : (
              <h1 className="font-heading text-2xl font-extrabold tracking-[-0.5px] tabular-nums">{title}</h1>
            )}
            <StatusBadge map={invoiceStatus} value={invoice.displayStatus} />
          </div>
          <p className="text-sm text-muted-foreground">{c.name}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {draft ? (
            <>
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/my-invoices/${invoice.id}/edit`} />}>
                <Pencil className="mr-1 h-4 w-4" />
                Upravit
              </Button>
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/api/my-invoices/${invoice.id}/pdf`} target="_blank" rel="noopener noreferrer" />}>
                <FileText className="mr-1 h-4 w-4" />
                Náhled PDF
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/api/my-invoices/${invoice.id}/pdf?download=1`} />}>
                <Download className="mr-1 h-4 w-4" />
                PDF
              </Button>
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/api/my-invoices/${invoice.id}/isdoc`} />}>
                <FileCode2 className="mr-1 h-4 w-4" />
                ISDOC
              </Button>
            </>
          )}
          <OwnInvoiceActions invoice={{ ...invoice, status: invoice.displayStatus }} detail />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Částka", value: formatAmount(invoice.amount) },
          { label: "Vystaveno", value: formatInvoiceDate(invoice.issuedAt) },
          { label: "Splatnost", value: formatInvoiceDate(invoice.dueAt) },
          invoice.paidAt
            ? { label: "Zaplaceno", value: formatInvoiceDate(invoice.paidAt) }
            : { label: "Variabilní symbol", value: invoice.variableSymbol ?? "při vystavení" },
        ].map((tile) => (
          <Card key={tile.label}>
            <CardContent className="pt-6">
              <p className="text-xs text-muted-foreground">{tile.label}</p>
              <p className="mt-1 font-medium tabular-nums">{tile.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Odběratel</CardTitle>
        </CardHeader>
        <CardContent className="space-y-0.5 text-sm">
          <p className="font-medium">{c.name}</p>
          {address.map((line) => (
            <p key={line} className="text-muted-foreground">{line}</p>
          ))}
          {(c.ico || c.dic) && (
            <p className="text-muted-foreground">
              {[c.ico && `IČO ${c.ico}`, c.dic && `DIČ ${c.dic}`].filter(Boolean).join(" · ")}
            </p>
          )}
          {c.email && <p className="text-muted-foreground">{c.email}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Položky</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Popis</TableHead>
                  <TableHead className="w-16 text-right">Ks</TableHead>
                  <TableHead className="w-32 text-right">Cena/ks</TableHead>
                  <TableHead className="w-16 text-right">Sleva</TableHead>
                  <TableHead className="w-32 text-right">Celkem</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.items.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell>{item.description}</TableCell>
                    <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatAmount(item.unitPrice)}</TableCell>
                    <TableCell className="text-right">{item.discountPercent ? `${item.discountPercent} %` : "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatAmount(invoiceLineTotal(item))}</TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={4} className="text-right font-medium">Celkem</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{formatAmount(invoice.amount)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <div className="divide-y md:hidden">
            {invoice.items.map((item, idx) => (
              <div key={idx} className="py-3 first:pt-0">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{item.description}</span>
                  <span className="shrink-0 font-medium tabular-nums">{formatAmount(invoiceLineTotal(item))}</span>
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">
                  {item.quantity} ks × {formatAmount(item.unitPrice)}
                  {item.discountPercent ? ` · sleva ${item.discountPercent} %` : ""}
                </div>
              </div>
            ))}
            <div className="flex justify-between pt-3 font-semibold">
              <span>Celkem</span>
              <span className="tabular-nums">{formatAmount(invoice.amount)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {invoice.note && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Poznámka</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm">{invoice.note}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
