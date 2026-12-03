import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { AppSidebar } from "@/components/app-sidebar";
import { AppTopbar } from "@/components/app-topbar";
import { RefreshProvider } from "@/components/refresh-context";
import { loadNavCounts } from "@/lib/nav-counts";
import type { NavFeature } from "@/lib/nav";
import type { MenuUser } from "@/components/user-menu";

export default async function AppLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  /** Modály přes intercepting routes (`@modal`), např. detail ticketu. */
  modal: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch user document for displayName and photoURL
  const db = getAdminFirestore();
  const [userDoc, counts] = await Promise.all([
    db.collection("users").doc(user.uid).get(),
    loadNavCounts(user.uid, user.role),
  ]);
  const userData = userDoc.data();
  const menuUser: MenuUser = {
    uid: user.uid,
    role: user.role,
    displayName: (userData?.displayName as string) ?? user.email,
    photoURL: (userData?.photoURL as string) ?? null,
  };
  // Sekce zapnuté jen tomuto účtu (Moje fakturace pod vlastním IČO).
  const features: NavFeature[] = userData?.ownInvoicing === true ? ["ownInvoicing"] : [];

  return (
    <div className="flex h-screen bg-background">
      <div className="hidden md:flex">
        <AppSidebar role={user.role} features={features} counts={counts} user={menuUser} />
      </div>
      <RefreshProvider>
        {/* Jeden posuvník pro lištu i obsah: lišta je přilepená a obsah pod ní prosvítá rozmazaný. */}
        <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          <AppTopbar user={menuUser} features={features} counts={counts} />
          <main className="flex-1 px-4 pt-5 pb-8 md:px-8 md:pt-6 md:pb-10">
            <div className="mx-auto w-full max-w-[1600px]">
              {children}
            </div>
          </main>
          {modal}
        </div>
      </RefreshProvider>
    </div>
  );
}
