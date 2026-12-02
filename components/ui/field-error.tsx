import { cn } from "@/lib/utils"

/** Chyba hned pod polem (README, Formulář v okně): červeně, oznámí ji i čtečka. */
function FieldError({ id, children, className }: { id?: string; children?: React.ReactNode; className?: string }) {
  if (!children) return null
  return (
    <p id={id} role="alert" className={cn("text-[13px] font-medium text-destructive", className)}>
      {children}
    </p>
  )
}

export { FieldError }
