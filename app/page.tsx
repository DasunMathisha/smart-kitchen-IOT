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
        <main
          className="relative min-h-screen bg-slate-950 bg-cover bg-center bg-fixed"
          style={{ backgroundImage: "url('/kitchen-bg.jpg')" }}
        >
          <div className="flex min-h-screen items-center justify-center bg-slate-950/88 text-sm text-slate-300 backdrop-blur-sm">
            Verifying session...
          </div>
        </main>
      }
    >
      <ProtectedDashboard />
    </Suspense>
  );
}
