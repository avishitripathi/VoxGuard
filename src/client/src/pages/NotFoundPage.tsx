import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <p className="text-5xl font-semibold text-slate-300">404</p>
      <p className="mt-3 text-slate-600">This page doesn't exist.</p>
      <Link to="/" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-700">
        Go to dashboard
      </Link>
    </div>
  );
}