import { BarChart3 } from "lucide-react";
import type { CategoryCount } from "../types";
import EmptyState from "./EmptyState";

export default function CategoryChart({ data }: { data: CategoryCount[] }) {
  const max = Math.max(...data.map((d) => d.count), 0);

  if (data.length === 0 || max === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No violations recorded"
        description="The category breakdown will appear once calls have been analyzed."
      />
    );
  }

  return (
    <ul className="space-y-4">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-medium text-slate-700">{d.label}</span>
            <span className="text-slate-500">{d.count}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div
              className="h-2 rounded-full bg-indigo-500"
              style={{ width: `${(d.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}