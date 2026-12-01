"use client";

import { useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const iso = (d: Date) => d.toLocaleDateString("sv-SE");

/** Export Mojí fakturace pro účetní: ZIP s ISDOC, PDF a přehledem v CSV. */
export function OwnExport() {
  const now = new Date();
  const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
  const [to, setTo] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 0)));

  function preset(kind: "lastMonth" | "month" | "quarter" | "year") {
    const y = now.getFullYear();
    const m = now.getMonth();
    if (kind === "lastMonth") {
      setFrom(iso(new Date(y, m - 1, 1)));
      setTo(iso(new Date(y, m, 0)));
    } else if (kind === "month") {
      setFrom(iso(new Date(y, m, 1)));
      setTo(iso(now));
    } else if (kind === "quarter") {
      const q = Math.floor(m / 3) * 3;
      setFrom(iso(new Date(y, q, 1)));
      setTo(iso(now));
    } else {
      setFrom(iso(new Date(y, 0, 1)));
      setTo(iso(now));
    }
  }

  function download() {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    window.location.href = `/api/my-invoices/export?${params}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => preset("lastMonth")}>Minulý měsíc</Button>
        <Button variant="secondary" size="sm" onClick={() => preset("month")}>Tento měsíc</Button>
        <Button variant="secondary" size="sm" onClick={() => preset("quarter")}>Toto čtvrtletí</Button>
        <Button variant="secondary" size="sm" onClick={() => preset("year")}>Tento rok</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="own-from">Vystaveno od</Label>
          <Input id="own-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="own-to">Vystaveno do</Label>
          <Input id="own-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          <span className="font-medium text-foreground">isdoc/</span>: faktury ve formátu ISDOC, účetní je načte do
          Pohody, Money, ABRA Flexi, iDokladu a dalších programů
        </li>
        <li><span className="font-medium text-foreground">pdf/</span>: stejné faktury jako PDF</li>
        <li><span className="font-medium text-foreground">prehled.csv</span>: seznam pro Excel, i se storny</li>
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={download}>
          <Download className="mr-2 h-4 w-4" />
          Stáhnout ZIP
        </Button>
        <Button variant="ghost" nativeButton={false} render={<Link href="/my-invoices" />}>
          Zpět na faktury
        </Button>
      </div>
    </div>
  );
}
