"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, ClipboardList, Loader2, Users } from "lucide-react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/AppShell";
import { AttendanceFeed } from "@/components/AttendanceFeed";
import { EmptyState } from "@/components/EmptyState";
import { getSupabase } from "@/lib/supabase";
import type { Session } from "@/lib/types";

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [totalStudents, setTotalStudents] = useState(0);
  const [todaySessions, setTodaySessions] = useState(0);
  const [activeSession, setActiveSession] = useState<Session | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const supabase = getSupabase();
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);

    const [students, sessionsToday, active] = await Promise.all([
      supabase.from("students").select("id", { count: "exact", head: true }),
      supabase
        .from("sessions")
        .select("id", { count: "exact", head: true })
        .gte("scheduled_start", start.toISOString())
        .lte("scheduled_start", end.toISOString()),
      supabase.from("sessions").select("*").eq("is_active", true).maybeSingle()
    ]);

    if (students.error) toast.error(students.error.message);
    if (sessionsToday.error) toast.error(sessionsToday.error.message);
    if (active.error) toast.error(active.error.message);

    setTotalStudents(students.count ?? 0);
    setTodaySessions(sessionsToday.count ?? 0);
    setActiveSession((active.data as Session | null) ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black text-ink">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">Monitor live taps and manage classroom sessions.</p>
        </div>
        <button className="tap-button-secondary" onClick={load} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Refresh
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard icon={<Users className="h-5 w-5" />} label="Total Students Registered" value={totalStudents} />
        <SummaryCard icon={<ClipboardList className="h-5 w-5" />} label="Active Session" value={activeSession ? activeSession.session_name : "None"} />
        <SummaryCard icon={<CalendarPlus className="h-5 w-5" />} label="Today's Sessions" value={todaySessions} />
      </div>

      <div className="my-6 grid gap-3 sm:grid-cols-3">
        <Link className="tap-button-primary" href="/sessions/new">
          <CalendarPlus className="h-4 w-4" />
          New Session
        </Link>
        <Link className="tap-button-secondary" href="/students">
          <Users className="h-4 w-4" />
          Student Registry
        </Link>
        <Link className="tap-button-secondary" href="/sessions">
          <ClipboardList className="h-4 w-4" />
          View Sessions
        </Link>
      </div>

      {loading ? (
        <div className="tap-card flex items-center gap-3 p-6 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-brand" />
          Loading dashboard
        </div>
      ) : activeSession ? (
        <AttendanceFeed session={activeSession} totalStudents={totalStudents} />
      ) : (
        <EmptyState title="No active session" body="Create a new session when the class or examination is ready to accept RFID taps." />
      )}
    </AppShell>
  );
}

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="tap-card p-4">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-lg bg-teal-50 text-brand">{icon}</div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          <p className="mt-1 truncate text-xl font-black text-ink">{value}</p>
        </div>
      </div>
    </div>
  );
}
