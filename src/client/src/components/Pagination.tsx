import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PaginationInfo } from "../types";

interface Props {
  pagination: PaginationInfo;
  onChange: (page: number) => void;
}

const btn =
  "rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

export default function Pagination({ pagination, onChange }: Props) {
  const { page, totalPages, total } = pagination;
  if (total === 0) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
      <span>
        {total} result{total === 1 ? "" : "s"} · Page {page} of {Math.max(totalPages, 1)}
      </span>
      <div className="flex gap-2">
        <button className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button className={btn} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}