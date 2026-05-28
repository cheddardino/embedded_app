"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Edit2, Loader2, Plus, Search, Trash2, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { getSupabase } from "@/lib/supabase";
import type { Student } from "@/lib/types";

type StudentForm = {
  full_name: string;
  student_number: string;
  section: string;
  rfid_uid: string;
};

const blankForm: StudentForm = {
  full_name: "",
  student_number: "",
  section: "4-1",
  rfid_uid: ""
};

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentForm>(blankForm);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await getSupabase().from("students").select("*").order("full_name");
    if (error) toast.error(error.message);
    else setStudents(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return students;
    return students.filter((student) =>
      [student.full_name, student.student_number, student.section, student.rfid_uid ?? ""].some((value) => value.toLowerCase().includes(needle))
    );
  }, [query, students]);

  function openCreate() {
    setEditing(null);
    setForm(blankForm);
    setModalOpen(true);
  }

  function openEdit(student: Student) {
    setEditing(student);
    setForm({
      full_name: student.full_name,
      student_number: student.student_number,
      section: student.section,
      rfid_uid: student.rfid_uid ?? ""
    });
    setModalOpen(true);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const payload = {
      full_name: form.full_name.trim(),
      student_number: form.student_number.trim(),
      section: form.section.trim() || "4-1",
      rfid_uid: form.rfid_uid.trim() || null
    };

    const request = editing
      ? getSupabase().from("students").update(payload).eq("id", editing.id)
      : getSupabase().from("students").insert(payload);
    const { error } = await request;

    if (error) toast.error(error.message);
    else {
      toast.success(editing ? "Student updated" : "Student added");
      setModalOpen(false);
      await load();
    }
    setSaving(false);
  }

  async function deleteStudent(student: Student) {
    const confirmed = window.confirm(`Delete ${student.full_name}? Attendance history will keep the RFID log, but the student record will be removed.`);
    if (!confirmed) return;
    const { error } = await getSupabase().from("students").delete().eq("id", student.id);
    if (error) toast.error(error.message);
    else {
      toast.success("Student deleted");
      await load();
    }
  }

  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const [headerLine, ...dataLines] = lines;
    const headers = parseCsvLine(headerLine).map((header) => header.trim().toLowerCase());
    const required = ["full_name", "student_number", "section"];
    const missing = required.filter((key) => !headers.includes(key));
    if (missing.length) {
      toast.error(`CSV is missing: ${missing.join(", ")}`);
      event.target.value = "";
      return;
    }

    const rows = dataLines.map((line) => {
      const values = parseCsvLine(line);
      const row = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
      return {
        full_name: row.full_name.trim(),
        student_number: row.student_number.trim(),
        section: row.section.trim() || "4-1"
      };
    }).filter((row) => row.full_name && row.student_number);

    if (!rows.length) {
      toast.error("No valid rows found");
      return;
    }

    setSaving(true);
    const { error } = await getSupabase().from("students").upsert(rows, { onConflict: "student_number" });
    if (error) toast.error(error.message);
    else {
      toast.success(`Imported ${rows.length} student${rows.length === 1 ? "" : "s"}`);
      await load();
    }
    setSaving(false);
    event.target.value = "";
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black text-ink">Student Registry</h1>
          <p className="mt-1 text-sm text-muted">Register students and bind RFID cards before sessions begin.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="tap-button-secondary cursor-pointer">
            <Upload className="h-4 w-4" />
            Import CSV
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={importCsv} disabled={saving} />
          </label>
          <button className="tap-button-primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Student
          </button>
        </div>
      </div>

      <div className="tap-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input className="tap-input pl-9" placeholder="Search name, number, section, or RFID" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <p className="text-sm text-muted">{filtered.length} shown</p>
        </div>

        {loading ? (
          <div className="flex items-center gap-3 p-6 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin text-brand" />
            Loading students
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No students found" body="Add students manually or import a CSV with full_name, student_number, and section columns." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="bg-gray-50">
                <tr>
                  <th className="tap-th">Full Name</th>
                  <th className="tap-th">Student Number</th>
                  <th className="tap-th">Section</th>
                  <th className="tap-th">RFID UID</th>
                  <th className="tap-th">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((student) => (
                  <tr key={student.id}>
                    <td className="tap-td font-semibold">{student.full_name}</td>
                    <td className="tap-td">{student.student_number}</td>
                    <td className="tap-td">{student.section}</td>
                    <td className="tap-td">
                      {student.rfid_uid ? (
                        <span className="font-mono text-xs">{student.rfid_uid}</span>
                      ) : (
                        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-bold text-muted ring-1 ring-gray-200">Unregistered</span>
                      )}
                    </td>
                    <td className="tap-td">
                      <div className="flex gap-2">
                        <button aria-label={`Edit ${student.full_name}`} className="tap-button-secondary px-3" onClick={() => openEdit(student)}>
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button aria-label={`Delete ${student.full_name}`} className="tap-button-danger px-3" onClick={() => deleteStudent(student)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4">
          <form onSubmit={save} className="tap-card w-full max-w-lg p-5">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-ink">{editing ? "Edit Student" : "Add Student"}</h2>
                <p className="text-sm text-muted">RFID UID can be added now or after the card is scanned.</p>
              </div>
              <button type="button" aria-label="Close form" className="tap-button-secondary px-3" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-4">
              <Field label="Full Name" value={form.full_name} onChange={(value) => setForm((current) => ({ ...current, full_name: value }))} required />
              <Field label="Student Number" value={form.student_number} onChange={(value) => setForm((current) => ({ ...current, student_number: value }))} required />
              <Field label="Section" value={form.section} onChange={(value) => setForm((current) => ({ ...current, section: value }))} required />
              <Field label="RFID UID" value={form.rfid_uid} onChange={(value) => setForm((current) => ({ ...current, rfid_uid: value }))} />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="tap-button-secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button className="tap-button-primary" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}

function Field({
  label,
  value,
  onChange,
  required = false
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block space-y-2">
      <span className="tap-label">{label}</span>
      <input className="tap-input" value={value} onChange={(event) => onChange(event.target.value)} required={required} />
    </label>
  );
}

function parseCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];
    if (char === "\"" && quoted && next === "\"") {
      current += "\"";
      index += 1;
    } else if (char === "\"") {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}
