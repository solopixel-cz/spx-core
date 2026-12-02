import { cn } from "@/lib/utils"

/** Skeleton s jemným leskem ve tvaru výsledku (místo spinneru v obsahu). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-shimmer rounded-md bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
