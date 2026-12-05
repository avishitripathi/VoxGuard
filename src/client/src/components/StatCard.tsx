import type { LucideIcon } from "lucide-react";

type Tone = "indigo" | "emerald" | "amber" | "red";

const tones: Record<Tone, string> = {
  indigo: "bg-indigo-50 text-indigo-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  red: "bg-red-50 text-red-600",
};

interface Props {
  label: string;
  value: number | null;
  icon: LucideIcon;
  tone: Tone;
}

export default function StatCard({ label, value, icon: Icon, tone }: Props) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-lg p-2 ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold text-slate-900">
        {value === null ? "—" : value.toLocaleString()}
      </p>
    </div>
  );
}