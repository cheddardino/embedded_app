import { ClipboardList } from "lucide-react";

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="grid min-h-56 place-items-center rounded-lg border border-dashed border-line bg-white p-8 text-center">
      <div>
        <ClipboardList className="mx-auto h-10 w-10 text-muted" />
        <h3 className="mt-3 text-base font-bold text-ink">{title}</h3>
        <p className="mt-1 max-w-md text-sm text-muted">{body}</p>
      </div>
    </div>
  );
}
