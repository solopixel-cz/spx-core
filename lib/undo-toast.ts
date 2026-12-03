import { toast } from "sonner";

/**
 * Toast s akcí „Vrátit“: náhrada za potvrzovací modál u měkkého mazání /
 * archivace. Akce se provede rovnou (optimisticky) a uživatel ji může vzít zpět
 * z toastu. Bez modálového okna.
 */
export function toastWithUndo(opts: {
  message: string;
  undo: () => void | Promise<void>;
  undoLabel?: string;
  duration?: number;
}) {
  toast.success(opts.message, {
    duration: opts.duration ?? 5000,
    action: {
      label: opts.undoLabel ?? "Vrátit",
      onClick: () => {
        void opts.undo();
      },
    },
  });
}

/**
 * Odložené trvalé smazání s možností vrátit: položka hned zmizí z UI, smazání
 * na serveru (`commit`) proběhne až po zavření toastu. „Vrátit“ ho zruší
 * a zavolá `onUndo` (vrácení položky do UI). Pro kolekce bez archivu.
 */
export function deferredDelete(opts: {
  message: string;
  commit: () => Promise<void>;
  onUndo: () => void;
  duration?: number;
}) {
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    void opts.commit();
  };
  toast.success(opts.message, {
    duration: opts.duration ?? 5000,
    onAutoClose: finish,
    onDismiss: finish,
    action: {
      label: "Vrátit",
      onClick: () => {
        if (settled) return;
        settled = true;
        opts.onUndo();
      },
    },
  });
}
