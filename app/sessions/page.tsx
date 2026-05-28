"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { getSupabase } from "@/lib/supabase";
import type { Session } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await getSupabase().from("sessions").select("*").order("scheduled_start", { ascending: false });
    if (error) toast.error(error.message);
    else setSessions(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black text-ink">Recorded Sessions</h1>
          <p className="mt-1 text-sm text-muted">Open a session to review logs, filter statuses, and export CSV files.</p>
        </div>
        <Link className="tap-button-primary" href="/sessions/new">
          <CalendarPlus className="h-4 w-4" />
          New Session
        </Link>
      </div>

      <div className="tap-card overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-3 p-6 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-brand" />
            Loading sessions
          </div>
        ) : sessions.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No sessions recorded" body="Create the first class or examination session to begin collecting attendance logs." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px]">
              <thead className="bg-gray-50">
                <tr>
                  <th className="tap-th">Name</th>
                  <th className="tap-th">Type</th>
                  <th className="tap-th">Date</th>
                  <th className="tap-th">Room</th>
                  <th className="tap-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id} className="transition hover:bg-gray-50">
                    <td className="tap-td font-semibold">
                      <Link href={`/sessions/${session.id}`} className="text-brand hover:underline">
                        {session.session_name}
                      </Link>
                    </td>
                    <td className="tap-td capitalize">{session.session_type}</td>
                    <td className="tap-td">{formatDateTime(session.scheduled_start)}</td>
                    <td className="tap-td">{session.room || "No room"}</td>
                    <td className="tap-td">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${session.is_active ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-gray-100 text-muted ring-gray-200"}`}>
                        {session.is_active ? "Active" : "Completed"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
