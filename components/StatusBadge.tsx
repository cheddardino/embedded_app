import type { AttendanceStatus } from "@/lib/types";
import { statusClass, statusLabel } from "@/lib/utils";

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${statusClass(status)}`}>{statusLabel(status)}</span>;
}
