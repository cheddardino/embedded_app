"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpenCheck, LayoutDashboard, LogOut, Menu, Users, X } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { AuthGuard } from "@/components/AuthGuard";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/students", label: "Students", icon: Users },
  { href: "/sessions", label: "Sessions", icon: BookOpenCheck }
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function signOut() {
    const { error } = await getSupabase().auth.signOut();
    if (error) {
      toast.error(error.message);
      return;
    }
    router.replace("/login");
  }

  const nav = (
    <nav className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition",
              active ? "bg-teal-50 text-brand" : "text-muted hover:bg-gray-100 hover:text-ink"
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <AuthGuard>
      <div className="min-h-screen bg-wash">
        <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-white p-5 lg:block">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-brand text-lg font-black text-white">T</div>
            <div>
              <p className="text-lg font-black text-ink">TapIn</p>
              <p className="text-xs text-muted">Smart classroom admin</p>
            </div>
          </Link>
          <div className="mt-8">{nav}</div>
          <button onClick={signOut} className="tap-button-secondary absolute bottom-5 left-5 right-5">
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </aside>

        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-white px-4 lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2 text-lg font-black text-ink">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-white">T</span>
            TapIn
          </Link>
          <button aria-label="Open navigation" className="tap-button-secondary px-3" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {open ? (
          <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)}>
            <div className="h-full w-72 bg-white p-5" onClick={(event) => event.stopPropagation()}>
              <div className="mb-8 flex items-center justify-between">
                <p className="text-lg font-black text-ink">TapIn</p>
                <button aria-label="Close navigation" className="tap-button-secondary px-3" onClick={() => setOpen(false)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              {nav}
              <button onClick={signOut} className="tap-button-secondary mt-8 w-full">
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        ) : null}

        <main className="lg:pl-64">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </AuthGuard>
  );
}
