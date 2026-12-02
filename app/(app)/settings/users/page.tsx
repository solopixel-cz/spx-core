"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useRefresh } from "@/components/refresh-context";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { SortableHead } from "@/components/sortable-head";
import { useTableSort } from "@/lib/use-table-sort";
import { Plus, UserX, UserCheck, KeyRound, Loader2 } from "lucide-react";

interface UserRow {
  id: string;
  email: string;
  displayName: string;
  role: "admin" | "member" | "sales";
  active: boolean;
  senderEmail?: string;
  senderName?: string;
  ownInvoicing?: boolean;
}

const roleLabels: Record<UserRow["role"], string> = {
  member: "Člen",
  sales: "Obchodník",
  admin: "Administrátor",
};

export default function UzivatelePage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  // Klíč právě probíhající řádkové akce, např. "uid-toggle" / "uid-reset" / "uid-role"
  const [actingKey, setActingKey] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useRefresh(fetchUsers);

  // Řazení tabulky (výchozí: jméno A–Z)
  const { sorted, sort, toggle } = useTableSort(
    users,
    {
      name: (u) => u.displayName,
      email: (u) => u.email,
      role: (u) => roleLabels[u.role] ?? u.role,
      sender: (u) => u.senderEmail || u.email,
      active: (u) => (u.active ? "Aktivní" : "Neaktivní"),
    },
    { key: "name", dir: "asc" },
  );

  async function handleToggleActive(user: UserRow) {
    setActingKey(`${user.id}-toggle`);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !user.active }),
      });

      if (!res.ok) throw new Error();
      toast.success(
        user.active ? "Uživatel deaktivován" : "Uživatel aktivován"
      );
      fetchUsers();
    } catch {
      toast.error("Nepodařilo se změnit stav uživatele");
    } finally {
      setActingKey(null);
    }
  }

  async function handleResetPassword(userId: string) {
    setActingKey(`${userId}-reset`);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: userId }),
      });
      if (!res.ok) throw new Error();
      const { tempPassword } = await res.json();
      toast.success(`Dočasné heslo: ${tempPassword}`, { duration: 15000 });
    } catch {
      toast.error("Nepodařilo se resetovat heslo");
    } finally {
      setActingKey(null);
    }
  }

  /** Moje fakturace pod vlastním IČO; v menu se ukáže po obnovení stránky. */
  async function handleOwnInvoicing(user: UserRow, on: boolean) {
    setActingKey(`${user.id}-invoicing`);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownInvoicing: on }),
      });
      if (!res.ok) throw new Error();
      toast.success(on ? "Moje fakturace zapnutá, v menu se ukáže po obnovení stránky" : "Moje fakturace vypnutá");
      fetchUsers();
    } catch {
      toast.error("Nepodařilo se uložit");
    } finally {
      setActingKey(null);
    }
  }

  async function handleChangeRole(
    userId: string,
    newRole: "admin" | "member" | "sales"
  ) {
    setActingKey(`${userId}-role`);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });

      if (!res.ok) throw new Error();
      toast.success("Role změněna");
      fetchUsers();
    } catch {
      toast.error("Nepodařilo se změnit roli");
    } finally {
      setActingKey(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Breadcrumbs
        backHref="/settings"
        items={[{ label: "Nastavení", href: "/settings" }, { label: "Uživatelé" }]}
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="font-heading text-[28px] leading-[1.05] font-extrabold tracking-[-1px] md:text-[32px]">Uživatelé</h1>
        </div>
        <Button size="sm" nativeButton={false} render={<Link href="/settings/users/new" />}>
          <Plus className="mr-2 h-4 w-4" />
          Přidat uživatele
        </Button>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHead sortKey="name" sort={sort} onSort={toggle}>Jméno</SortableHead>
              <SortableHead sortKey="email" sort={sort} onSort={toggle}>E-mail</SortableHead>
              <SortableHead sortKey="role" sort={sort} onSort={toggle}>Role</SortableHead>
              <SortableHead sortKey="sender" sort={sort} onSort={toggle}>Odesílatel</SortableHead>
              <SortableHead sortKey="active" sort={sort} onSort={toggle}>Stav</SortableHead>
              <TableHead title="Faktury pod vlastním IČO (Finance → Moje fakturace)">Moje fakturace</TableHead>
              <TableHead className="w-24">Akce</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">
                  {user.displayName}
                </TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  <Select
                    value={user.role}
                    disabled={actingKey === `${user.id}-role`}
                    onValueChange={(val) =>
                      handleChangeRole(user.id, val as "admin" | "member" | "sales")
                    }
                  >
                    <SelectTrigger className="h-8 w-36" aria-label={`Role: ${user.displayName}`}>
                      {actingKey === `${user.id}-role` && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Člen</SelectItem>
                      <SelectItem value="sales">Obchodník</SelectItem>
                      <SelectItem value="admin">Administrátor</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <div className="space-y-1">
                    <Input
                      className="h-7 text-xs w-40"
                      placeholder={user.email}
                      defaultValue={user.senderEmail ?? ""}
                      onBlur={async (e) => {
                        const val = e.target.value.trim();
                        if (val === (user.senderEmail ?? "")) return;
                        try {
                          const res = await fetch(`/api/users/${user.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ senderEmail: val || null }),
                          });
                          if (!res.ok) {
                            const data = await res.json();
                            toast.error(data.error || "Chyba");
                            return;
                          }
                          toast.success("Odesílatel uložen");
                          fetchUsers();
                        } catch {
                          toast.error("Nepodařilo se uložit");
                        }
                      }}
                    />
                    <Input
                      className="h-7 text-xs w-40"
                      placeholder={user.displayName}
                      defaultValue={user.senderName ?? ""}
                      onBlur={async (e) => {
                        const val = e.target.value.trim();
                        if (val === (user.senderName ?? "")) return;
                        try {
                          await fetch(`/api/users/${user.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ senderName: val || null }),
                          });
                          toast.success("Jméno odesílatele uloženo");
                          fetchUsers();
                        } catch {
                          toast.error("Nepodařilo se uložit");
                        }
                      }}
                    />
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={user.active ? "default" : "secondary"}>
                    {user.active ? "Aktivní" : "Neaktivní"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <label className="flex items-center gap-2 text-sm">
                    {actingKey === `${user.id}-invoicing` ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Checkbox
                        checked={user.ownInvoicing === true}
                        disabled={(user.role !== "admin" && user.role !== "member") || actingKey !== null}
                        onCheckedChange={(on) => handleOwnInvoicing(user, on)}
                        aria-label={`Moje fakturace pro ${user.displayName}`}
                      />
                    )}
                    <span className="text-muted-foreground">{user.ownInvoicing ? "Zapnuto" : "—"}</span>
                  </label>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleResetPassword(user.id)}
                      title="Resetovat heslo"
                      disabled={actingKey === `${user.id}-reset` || actingKey === `${user.id}-toggle`}
                    >
                      {actingKey === `${user.id}-reset` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleToggleActive(user)}
                      title={user.active ? "Deaktivovat" : "Aktivovat"}
                      disabled={actingKey === `${user.id}-toggle` || actingKey === `${user.id}-reset`}
                    >
                      {actingKey === `${user.id}-toggle` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : user.active ? (
                        <UserX className="h-4 w-4" />
                      ) : (
                        <UserCheck className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {users.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  Žádní uživatelé
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
