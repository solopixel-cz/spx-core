import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { AppSidebar } from "@/components/app-sidebar";
import { AppTopbar } from "@/components/app-topbar";
import { RefreshProvider } from "@/components/refresh-context";
import type { NavFeature } from "@/lib/nav";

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
  const userDoc = await db.collection("users").doc(user.uid).get();
  const userData = userDoc.data();
  const displayName = (userData?.displayName as string) ?? user.email;
  const photoURL = (userData?.photoURL as string) ?? null;
  // Sekce zapnuté jen tomuto účtu (Moje fakturace pod vlastním IČO).
  const features: NavFeature[] = userData?.ownInvoicing === true ? ["ownInvoicing"] : [];

  return (
    <div className="flex h-screen bg-canvas">
      <div className="hidden md:flex">
        <AppSidebar role={user.role} features={features} />
      </div>
      <RefreshProvider>
        <div className="flex flex-1 flex-col overflow-hidden">
          <AppTopbar user={user} displayName={displayName} photoURL={photoURL} features={features} />
          {/* Stránky leží na plátně (hlavička, drobečky, filtry), bílé jsou jen
              povrchy s obsahem. Šířka omezená pro pohodlnou práci na širokém monitoru. */}
          <main className="flex-1 overflow-x-hidden overflow-y-auto px-4 pt-2 pb-8 md:px-8 md:pb-10">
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
