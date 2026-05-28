import { clsx, type ClassValue } from "clsx";
import type { AttendanceLogWithStudent, AttendanceStatus } from "@/lib/types";

export function cn(...values: ClassValue[]) {
  return clsx(values);
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

export function toInputDateTime(value?: string) {
  const date = value ? new Date(value) : new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function fromInputDateTime(value: string) {
  return new Date(value).toISOString();
}

export function statusLabel(status: AttendanceStatus) {
  if (status === "present") return "Present";
  if (status === "late") return "Late";
  return "Absent";
}

export function statusClass(status: AttendanceStatus) {
  if (status === "present") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "late") return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-rose-50 text-rose-700 ring-rose-200";
}

export function downloadCsv(filename: string, rows: Record<string, string | number | null>[]) {
  const headers = Object.keys(rows[0] ?? {});
  const escape = (value: string | number | null) => {
    const text = value == null ? "" : String(value);
    return `"${text.replaceAll("\"", "\"\"")}"`;
  };
  const csv = [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function attendanceCounters(totalStudents: number, logs: AttendanceLogWithStudent[]) {
  const present = logs.filter((log) => log.status === "present").length;
  const late = logs.filter((log) => log.status === "late").length;
  const absent = logs.filter((log) => log.status === "absent").length;
  const tappedStudentIds = new Set(logs.filter((log) => log.status !== "absent").map((log) => log.student_id).filter(Boolean));
  return {
    present,
    late,
    absent,
    notYetTapped: Math.max(totalStudents - tappedStudentIds.size - absent, 0)
  };
}
