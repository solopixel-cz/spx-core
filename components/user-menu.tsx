"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { Bell, Loader2, LogOut, MoreHorizontal, User } from "lucide-react";
import { getClientAuth } from "@/lib/firebase/client";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { UserRole } from "@/lib/nav";

export interface MenuUser {
  uid: string;
  role: UserRole;
  displayName: string;
  photoURL: string | null;
}

const roleLabel = (role: UserRole) => (role === "admin" ? "Admin" : role === "sales" ? "Obchodník" : "Člen");

function initials(name: string): string {
  const parts = name.split(/[\s@.]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (name[0] ?? "?").toUpperCase();
}

/** Avatar uživatele v panelu: navy čtverec s mint iniciálami (zaoblení 10), nebo fotka. */
function MeAvatar({ user }: { user: MenuUser }) {
  return user.photoURL ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.photoURL} alt="" className="size-9 shrink-0 rounded-[10px] object-cover" />
  ) : (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-emph text-[13px] font-bold text-emph-mark dark:bg-mint dark:text-navy">
      {initials(user.displayName)}
    </span>
  );
}

/**
 * Uživatel dole v bočním panelu: avatar, jméno, role a menu (profil, notifikace,
 * odhlášení). `compact` = jen avatar (sbalený panel pod 1024 px).
 */
export function UserMenu({ user, compact = false }: { user: MenuUser; compact?: boolean }) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOut(getClientAuth());
    } catch {
      // ignore client signout errors
    }
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Účet a odhlášení"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors duration-150 outline-none hover:bg-sidebar-accent focus-visible:ring-4 focus-visible:ring-ring/35",
              compact && "justify-center"
            )}
          />
        }
      >
        <MeAvatar user={user} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-sm font-bold text-foreground dark:text-white">{user.displayName}</b>
              <small className="block text-xs text-muted-foreground">{roleLabel(user.role)}</small>
            </span>
            <MoreHorizontal className="size-[18px] shrink-0 text-[var(--sidebar-muted)]" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuItem onClick={() => router.push("/profile")}>
          <User className="mr-2 h-4 w-4" />
          Můj profil
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push("/profile/notifications")}>
          <Bell className="mr-2 h-4 w-4" />
          Notifikace
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={(e) => {
            // Zabraň zavření menu, ať je spinner vidět během odhlašování
            e.preventDefault();
            if (!loggingOut) handleLogout();
          }}
          disabled={loggingOut}
        >
          {loggingOut ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
          {loggingOut ? "Odhlašuji..." : "Odhlásit se"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
