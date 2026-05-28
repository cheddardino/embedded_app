"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Power, RefreshCcw } from "lucide-react";
import toast from "react-hot-toast";
import { getSupabase } from "@/lib/supabase";
import type { AttendanceLogWithStudent, Session, Student } from "@/lib/types";
import { attendanceCounters, formatTime } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";

export function AttendanceFeed({
  session,
  totalStudents,
  showEndSession = true
}: {
  session: Session;
  totalStudents: number;
  showEndSession?: boolean;
}) {
  const [logs, setLogs] = useState<AttendanceLogWithStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [ending, setEnding] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    const { data, error } = await getSupabase()
      .from("attendance_logs")
      .select("*, students(full_name, student_number, section)")
      .eq("session_id", session.id)
      .order("tapped_at", { ascending: false });

    if (error) {
      toast.error(error.message);
    } else {
      setLogs((data ?? []) as AttendanceLogWithStudent[]);
    }
    setLoading(false);
  }, [session.id]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    const supabase = getSupabase();
    const channel = supabase
      .channel(`attendance-feed-${session.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "attendance_logs", filter: `session_id=eq.${session.id}` },
        async (payload) => {
          if (payload.eventType === "DELETE") {
            setLogs((current) => current.filter((log) => log.id !== payload.old.id));
            return;
          }

          const row = payload.new as AttendanceLogWithStudent;
          let student: Pick<Student, "full_name" | "student_number" | "section"> | null = null;
          if (row.student_id) {
            const { data } = await supabase
              .from("students")
              .select("full_name, student_number, section")
              .eq("id", row.student_id)
              .single();
            student = data;
          }

          setLogs((current) => {
            const enriched = { ...row, students: student };
            const withoutOld = current.filter((log) => log.id !== enriched.id);
            return [enriched, ...withoutOld].sort((a, b) => new Date(b.tapped_at).getTime() - new Date(a.tapped_at).getTime());
          });
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") toast.success("Live attendance connected");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session.id]);

  const counters = useMemo(() => attendanceCounters(totalStudents, logs), [logs, totalStudents]);

  async function endSession() {
    setEnding(true);
    const supabase = getSupabase();
    const { error: finalizeError } = await supabase.rpc("finalize_absences", { session_id: session.id });
    if (finalizeError) {
      toast.error(finalizeError.message);
      setEnding(false);
      return;
    }

    const { error: updateError } = await supabase.from("sessions").update({ is_active: false }).eq("id", session.id);
    if (updateError) {
      toast.error(updateError.message);
    } else {
      toast.success("Session ended and absences finalized");
      await loadLogs();
    }
    setEnding(false);
  }

  return (
    <section className="tap-card overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-ink">{session.session_name}</h2>
          <p className="text-sm text-muted">
            {session.room || "No room"} · {session.subject || "No subject"} · {session.session_type}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="tap-button-secondary" onClick={loadLogs} disabled={loading}>
            <RefreshCcw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {showEndSession && session.is_active ? (
            <button className="tap-button-danger" onClick={endSession} disabled={ending}>
              {ending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
              End Session
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 p-4 md:grid-cols-4">
        {[
          ["Present", counters.present, "text-emerald-700"],
          ["Late", counters.late, "text-amber-700"],
          ["Absent", counters.absent, "text-rose-700"],
          ["Not Yet Tapped", counters.notYetTapped, "text-gray-700"]
        ].map(([label, value, color]) => (
          <div key={label} className="rounded-lg border border-line bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
            <p className={`mt-1 text-2xl font-black ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center gap-3 p-6 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-brand" />
          Loading attendance feed
        </div>
      ) : logs.length === 0 ? (
        <div className="p-4">
          <EmptyState title="No taps yet" body="Attendance records will appear here as RFID cards are scanned by the ESP32." />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-gray-50">
              <tr>
                <th className="tap-th">Student</th>
                <th className="tap-th">Status</th>
                <th className="tap-th">Seat</th>
                <th className="tap-th">RFID UID</th>
                <th className="tap-th">Time</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="tap-td">
                    <p className="font-semibold">{log.students?.full_name ?? "Unknown card"}</p>
                    <p className="text-xs text-muted">{log.students?.student_number ?? "No student match"}</p>
                  </td>
                  <td className="tap-td">
                    <StatusBadge status={log.status} />
                  </td>
                  <td className="tap-td">{log.seat_number ?? "Unassigned"}</td>
                  <td className="tap-td font-mono text-xs">{log.rfid_uid}</td>
                  <td className="tap-td">{formatTime(log.tapped_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
