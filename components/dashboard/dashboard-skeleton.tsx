import { Skeleton } from "@/components/ui/skeleton";
import { KpiGrid } from "@/components/kpi-card";

/** Obal karty ve skeletonu: stejný okraj a zaoblení jako výsledek. */
function Shell({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-[20px] border bg-card p-5 ${className ?? ""}`}>{children}</div>;
}

/** Výška sloupců grafu ve skeletonu (jen tvar, ne data). */
const BARS = [46, 62, 38, 70, 55, 82];

/**
 * Načítání dashboardu ve tvaru výsledku: hlavička, 4 KPI, Na dnešek,
 * Měsíční příjem a Obchod (README, bod 4: skeleton místo spinneru).
 */
export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Načítám přehled">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="space-y-3">
          <Skeleton className="h-8 w-56 rounded-lg" />
          <Skeleton className="h-4 w-80 max-w-[70vw]" />
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Skeleton className="h-8 w-24 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-9 w-36 rounded-full" />
        </div>
      </div>

      <KpiGrid>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-2xl border bg-card px-[18px] py-4">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="mt-3.5 mb-2.5 h-7 w-28 rounded-lg" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </KpiGrid>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_440px]">
        <Shell>
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-3.5 w-64 max-w-[60vw]" />
            </div>
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
          <div className="mt-5 space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-[38px] shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-7 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </Shell>

        <div className="grid min-w-0 items-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Shell>
            <Skeleton className="h-5 w-36" />
            <Skeleton className="mt-3 h-7 w-28 rounded-lg" />
            <div className="mt-4 flex h-28 items-end gap-2.5">
              {BARS.map((h, i) => (
                <Skeleton key={i} className="flex-1 rounded-lg" style={{ height: `${h}%` }} />
              ))}
            </div>
          </Shell>
          <Shell>
            <Skeleton className="h-5 w-40" />
            <div className="mt-4 space-y-3.5">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-5 w-20 rounded-lg" />
                  <Skeleton className="h-2 flex-1 rounded-full" />
                  <Skeleton className="h-3.5 w-6" />
                </div>
              ))}
            </div>
          </Shell>
        </div>
      </div>
    </div>
  );
}
