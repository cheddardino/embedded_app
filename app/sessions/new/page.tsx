"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Shuffle, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AppShell } from "@/components/AppShell";
import { getSupabase } from "@/lib/supabase";
import type { Student } from "@/lib/types";
import { fromInputDateTime, toInputDateTime } from "@/lib/utils";

type SessionForm = {
  session_name: string;
  session_type: "regular" | "examination";
  subject: string;
  room: string;
  total_seats: number;
  scheduled_start: string;
  late_cutoff: string;
  attendance_end: string;
};

const now = new Date();
const defaults: SessionForm = {
  session_name: "",
  session_type: "regular",
  subject: "CMPE 409",
  room: "",
  total_seats: 40,
  scheduled_start: toInputDateTime(now.toISOString()),
  late_cutoff: toInputDateTime(new Date(now.getTime() + 15 * 60 * 1000).toISOString()),
  attendance_end: toInputDateTime(new Date(now.getTime() + 60 * 60 * 1000).toISOString())
};

export default function NewSessionPage() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [form, setForm] = useState<SessionForm>(defaults);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    const { data, error } = await getSupabase().from("students").select("*").order("full_name");
    if (error) toast.error(error.message);
    else {
      const rows = (data ?? []) as Student[];
      setStudents(rows);
      setAssignments(Object.fromEntries(rows.map((student) => [student.id, ""])));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const basicComplete = form.session_name.trim() && form.total_seats > 0 && form.scheduled_start && form.late_cutoff && form.attendance_end;

  const validation = useMemo(() => validateAssignments(assignments, form.total_seats, students.length), [assignments, form.total_seats, students.length]);

  function autoAssign() {
    if (form.total_seats < students.length) {
      toast.error("Total seats must be at least the number of enrolled students");
      return;
    }
    const seats = Array.from({ length: form.total_seats }, (_, index) => index + 1).sort(() => Math.random() - 0.5);
    setAssignments(Object.fromEntries(students.map((student, index) => [student.id, String(seats[index])])));
    toast.success("Seats randomized");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!basicComplete) {
      toast.error("Complete the basic session fields");
      return;
    }
    if (new Date(form.late_cutoff) <= new Date(form.scheduled_start)) {
      toast.error("Late cutoff must be after scheduled start");
      return;
    }
    if (new Date(form.attendance_end) <= new Date(form.late_cutoff)) {
      toast.error("Attendance end must be after late cutoff");
      return;
    }
    if (validation.errors.length) {
      toast.error(validation.errors[0]);
      return;
    }

    setSaving(true);
    const supabase = getSupabase();
    const { error: deactivateError } = await supabase.from("sessions").update({ is_active: false }).eq("is_active", true);
    if (deactivateError) {
      toast.error(deactivateError.message);
      setSaving(false);
      return;
    }

    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .insert({
        session_name: form.session_name.trim(),
        session_type: form.session_type,
        subject: form.subject.trim() || null,
        room: form.room.trim() || null,
        total_seats: form.total_seats,
        scheduled_start: fromInputDateTime(form.scheduled_start),
        late_cutoff: fromInputDateTime(form.late_cutoff),
        attendance_end: fromInputDateTime(form.attendance_end),
        is_active: true
      })
      .select()
      .single();

    if (sessionError || !session) {
      toast.error(sessionError?.message ?? "Could not create session");
      setSaving(false);
      return;
    }

    const rows = Object.entries(assignments)
      .filter(([, seat]) => seat.trim())
      .map(([student_id, seat]) => ({
        session_id: session.id,
        student_id,
        seat_number: Number(seat)
      }));

    if (rows.length) {
      const { error: seatError } = await supabase.from("seat_assignments").insert(rows);
      if (seatError) {
        toast.error(seatError.message);
        setSaving(false);
        return;
      }
    }

    toast.success("Session created and activated");
    router.push(`/sessions/${session.id}`);
  }

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-black text-ink">New Session</h1>
        <p className="mt-1 text-sm text-muted">Configure the attendance window and seat plan before RFID taps begin.</p>
      </div>

      <form onSubmit={submit} className="space-y-6">
        <section className="tap-card p-5">
          <h2 className="text-lg font-black text-ink">Session Setup</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label="Session Name" value={form.session_name} onChange={(value) => setForm((current) => ({ ...current, session_name: value }))} required />
            <label className="block space-y-2">
              <span className="tap-label">Session Type</span>
              <select className="tap-input" value={form.session_type} onChange={(event) => setForm((current) => ({ ...current, session_type: event.target.value as SessionForm["session_type"] }))}>
                <option value="regular">Regular</option>
                <option value="examination">Examination</option>
              </select>
            </label>
            <Field label="Subject" value={form.subject} onChange={(value) => setForm((current) => ({ ...current, subject: value }))} />
            <Field label="Room" value={form.room} onChange={(value) => setForm((current) => ({ ...current, room: value }))} />
            <label className="block space-y-2">
              <span className="tap-label">Total Seats</span>
              <input className="tap-input" type="number" min={1} value={form.total_seats} onChange={(event) => setForm((current) => ({ ...current, total_seats: Number(event.target.value) }))} required />
            </label>
            <Field label="Scheduled Start" type="datetime-local" value={form.scheduled_start} onChange={(value) => setForm((current) => ({ ...current, scheduled_start: value }))} required />
            <Field label="Late Cutoff" type="datetime-local" value={form.late_cutoff} onChange={(value) => setForm((current) => ({ ...current, late_cutoff: value }))} required />
            <Field label="Attendance End" type="datetime-local" value={form.attendance_end} onChange={(value) => setForm((current) => ({ ...current, attendance_end: value }))} required />
          </div>
        </section>

        {basicComplete ? (
          <section className="tap-card overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-black text-ink">Seat Assignment</h2>
                <p className="text-sm text-muted">{students.length} enrolled student{students.length === 1 ? "" : "s"} loaded.</p>
              </div>
              <button type="button" className="tap-button-secondary" onClick={autoAssign} disabled={loading || !students.length}>
                <Shuffle className="h-4 w-4" />
                Auto-assign randomly
              </button>
            </div>
            {loading ? (
              <div className="flex items-center gap-3 p-6 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-brand" />
                Loading students
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px]">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="tap-th">Student</th>
                      <th className="tap-th">Student Number</th>
                      <th className="tap-th">Seat Number</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student.id}>
                        <td className="tap-td font-semibold">{student.full_name}</td>
                        <td className="tap-td">{student.student_number}</td>
                        <td className="tap-td">
                          <input
                            className="tap-input max-w-32"
                            type="number"
                            min={1}
                            max={form.total_seats}
                            value={assignments[student.id] ?? ""}
                            onChange={(event) => setAssignments((current) => ({ ...current, [student.id]: event.target.value }))}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {validation.errors.length ? <p className="border-t border-line p-4 text-sm font-semibold text-danger">{validation.errors[0]}</p> : null}
          </section>
        ) : null}

        <div className="flex justify-end">
          <button className="tap-button-primary" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Create Active Session
          </button>
        </div>
      </form>
    </AppShell>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block space-y-2">
      <span className="tap-label">{label}</span>
      <input className="tap-input" type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} />
    </label>
  );
}

function validateAssignments(assignments: Record<string, string>, totalSeats: number, studentCount: number) {
  const seats = Object.values(assignments).map((seat) => seat.trim()).filter(Boolean);
  const numbers = seats.map(Number);
  const errors: string[] = [];
  if (studentCount > totalSeats) {
    errors.push("Total seats must be at least the number of enrolled students");
  }
  if (seats.length !== studentCount) {
    errors.push("Every enrolled student must have a seat number");
  }
  if (numbers.some((seat) => !Number.isInteger(seat) || seat < 1 || seat > totalSeats)) {
    errors.push(`Seat numbers must be whole numbers from 1 to ${totalSeats}`);
  }
  if (new Set(numbers).size !== numbers.length) {
    errors.push("Duplicate seat numbers are not allowed");
  }
  return { errors };
}
