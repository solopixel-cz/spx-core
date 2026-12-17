"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CheckIcon, InfoIcon, TriangleAlertIcon, XIcon, Loader2Icon } from "lucide-react"

/** Čtvereček s ikonou vlevo v toastu (README: mint čtvereček s fajfkou). */
function Mark({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`flex size-7 shrink-0 items-center justify-center rounded-[8px] [&_svg]:size-4 [&_svg]:stroke-[2.5] ${className}`}>
      {children}
    </span>
  )
}

/**
 * Toast (README, Okno, panel, toast, ⌘K): navy dole vpravo, mint čtvereček
 * s fajfkou, 5 s. U archivace a mazání akce „Vrátit“ (mint text vpravo).
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position="bottom-right"
      duration={5000}
      className="toaster group"
      icons={{
        success: (
          <Mark className="bg-mint text-navy">
            <CheckIcon />
          </Mark>
        ),
        info: (
          <Mark className="bg-white/12 text-mint">
            <InfoIcon />
          </Mark>
        ),
        warning: (
          <Mark className="bg-[var(--st-yellow-dot)] text-navy">
            <TriangleAlertIcon />
          </Mark>
        ),
        error: (
          <Mark className="bg-[var(--st-red-dot)] text-navy">
            <XIcon />
          </Mark>
        ),
        loading: (
          <Mark className="bg-white/12 text-mint">
            <Loader2Icon className="animate-spin" />
          </Mark>
        ),
      }}
      style={
        {
          "--normal-bg": "var(--float)",
          "--normal-text": "#FFFFFF",
          "--normal-border": "var(--float-border)",
          "--border-radius": "16px",
          "--width": "380px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "cn-toast !items-center !gap-3 !px-4 !py-3 !shadow-[0_22px_40px_-20px_rgba(11,17,33,0.6)] dark:!border-[#2A3852] dark:!bg-[#16213A]",
          icon: "!m-0 !size-7",
          title: "!text-sm !font-bold",
          description: "!text-[13px] !text-white/70",
          actionButton:
            "!ml-auto !h-auto !bg-transparent !px-1 !text-sm !font-bold !text-mint hover:!underline focus-visible:!ring-2 focus-visible:!ring-mint",
          cancelButton: "!bg-white/10 !text-white",
          closeButton: "!border-float-border !bg-float !text-white",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
