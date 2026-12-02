import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

/** Stránka nebo záznam neexistuje (nebo je sekce pro účet vypnutá). */
export default function NotFound() {
  return (
    <EmptyState
      className="mx-auto mt-10 max-w-xl"
      title="Tady nic není"
      description="Stránka neexistuje, záznam byl smazán, nebo tahle sekce pro tvůj účet není zapnutá."
      action={
        <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
          <ArrowLeft />
          Na Dashboard
        </Button>
      }
    />
  );
}
