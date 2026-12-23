import type { FieldError } from "../services/api";

export default function FormError({ message, fieldErrors = [] }: { message: string | null; fieldErrors?: FieldError[] }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <p className="font-medium">{message}</p>
      {fieldErrors.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {fieldErrors.map((f, i) => (
            <li key={i}>{f.path ? `${f.path}: ` : ""}{f.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
