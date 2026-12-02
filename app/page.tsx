import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { KitchenDashboard } from "@/components/KitchenDashboard";

async function ProtectedDashboard() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  return <KitchenDashboard user={user} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Verifying session...
        </main>
      }
    >
      <ProtectedDashboard />
    </Suspense>
  );
}
