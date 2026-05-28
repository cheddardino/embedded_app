"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/AppShell";
import { AttendanceFeed } from "@/components/AttendanceFeed";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { getSupabase } from "@/lib/supabase";
import type { AttendanceLogWithStudent, AttendanceStatus, Session } from "@/lib/types";
import { downloadCsv, formatDateTime } from "@/lib/utils";

const filters = ["all", "present", "late", "absent"] as const;
type Filter = (typeof filters)[number];

export default function SessionDetailPage({ params }: { params: { id: string } }) {
  const [session, setSession] = useState<Session | null>(null);
  const [logs, setLogs] = useState<AttendanceLogWithStudent[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const supabase = getSupabase();
    const [sessionResult, logsResult, studentsResult] = await Promise.all([
      supabase.from("sessions").select("*").eq("id", params.id).single(),
      supabase
        .from("attendance_logs")
        .select("*, students(full_name, student_number, section)")
        .eq("session_id", params.id)
        .order("tapped_at", { ascending: false }),
      supabase.from("students").select("id", { count: "exact", head: true })
    ]);

    if (sessionResult.error) toast.error(sessionResult.error.message);
    if (logsResult.error) toast.error(logsResult.error.message);
    if (studentsResult.error) toast.error(studentsResult.error.message);

    setSession((sessionResult.data as Session | null) ?? null);
    setLogs((logsResult.data ?? []) as AttendanceLogWithStudent[]);
    setTotalStudents(studentsResult.count ?? 0);
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const supabase = getSupabase();
    const channel = supabase
      .channel(`session-detail-${params.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_logs", filter: `session_id=eq.${params.id}` }, () => {
        load();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load, params.id]);

  const filtered = useMemo(() => (filter === "all" ? logs : logs.filter((log) => log.status === filter)), [filter, logs]);

  function exportCurrent() {
    if (!filtered.length) {
      toast.error("No rows to export");
      return;
    }
    downloadCsv(
      `${session?.session_name ?? "session"}-${filter}.csv`,
      filtered.map((log) => ({
        full_name: log.students?.full_name ?? "Unknown card",
        student_number: log.students?.student_number ?? "",
        status: log.status,
        tapped_at: log.tapped_at,
        seat_number: log.seat_number,
        rfid_uid: log.rfid_uid
      }))
    );
  }

  return (
    <AppShell>
      {loading ? (
        <div className="tap-card flex items-center gap-3 p-6 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-brand" />
          Loading session
        </div>
      ) : !session ? (
        <EmptyState title="Session not found" body="The requested session may have been deleted." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Link href="/sessions" className="text-sm font-semibold text-brand hover:underline">
                Back to sessions
              </Link>
              <h1 className="mt-2 text-2xl font-black text-ink">{session.session_name}</h1>
              <p className="mt-1 text-sm text-muted">
                {formatDateTime(session.scheduled_start)} · {session.room || "No room"} · {session.subject || "No subject"}
              </p>
            </div>
            <button className="tap-button-secondary" onClick={exportCurrent}>
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>

          {session.is_active ? <AttendanceFeed session={session} totalStudents={totalStudents} /> : null}

          <section className="tap-card overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-ink">Attendance Logs</h2>
                <p className="text-sm text-muted">{filtered.length} row{filtered.length === 1 ? "" : "s"} shown.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {filters.map((item) => (
                  <button
                    key={item}
                    className={filter === item ? "tap-button-primary" : "tap-button-secondary"}
                    onClick={() => setFilter(item)}
                  >
                    {item === "all" ? "All" : label(item)}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No logs for this filter" body="Try a different status tab or wait for new RFID taps to arrive." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px]">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="tap-th">Student</th>
                      <th className="tap-th">Student Number</th>
                      <th className="tap-th">Status</th>
                      <th className="tap-th">Tapped At</th>
                      <th className="tap-th">Seat</th>
                      <th className="tap-th">RFID UID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((log) => (
                      <tr key={log.id}>
                        <td className="tap-td font-semibold">{log.students?.full_name ?? "Unknown card"}</td>
                        <td className="tap-td">{log.students?.student_number ?? ""}</td>
                        <td className="tap-td">
                          <StatusBadge status={log.status} />
                        </td>
                        <td className="tap-td">{formatDateTime(log.tapped_at)}</td>
                        <td className="tap-td">{log.seat_number ?? "Unassigned"}</td>
                        <td className="tap-td font-mono text-xs">{log.rfid_uid}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

function label(status: AttendanceStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
