"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (!data.session && pathname !== "/login") {
        router.replace("/login");
        return;
      }
      if (data.session && pathname === "/login") {
        router.replace("/dashboard");
        return;
      }
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session && pathname !== "/login") router.replace("/login");
      if (session && pathname === "/login") router.replace("/dashboard");
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [pathname, router]);

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-wash">
        <div className="flex items-center gap-3 text-sm font-medium text-muted">
          <Loader2 className="h-5 w-5 animate-spin text-brand" />
          Checking session
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
