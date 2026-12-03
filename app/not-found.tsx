import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

/** Neznámá adresa mimo aplikaci (bez bočního panelu). */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <EmptyState
        className="w-full max-w-xl"
        title="Tady nic není"
        description="Stránka neexistuje nebo byla přesunuta."
        action={
          <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
            <ArrowLeft />
            Na Dashboard
          </Button>
        }
      />
    </main>
  );
}
