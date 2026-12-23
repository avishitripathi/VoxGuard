export interface FieldError {
  path: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldError[];
  constructor(message: string, status: number, fieldErrors: FieldError[] = []) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// AuthProvider registers a function here that signs the user out in the UI when the server
// says the session is no longer valid (expired, logged out elsewhere, account deactivated).
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};
// 401 is a normal answer on these (wrong password, "not signed in yet"), so don't treat it as an expired session
const EXPECTED_401 = ["/auth/login", "/auth/register", "/auth/me"];

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin", // sends the httpOnly login cookie (same origin in dev and on Vercel)
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Is the backend running?", 0);
  }
  if (!res.ok) {
    if (res.status === 401 && !EXPECTED_401.includes(path)) onUnauthorized?.();
    const err = await res.json().catch(() => null);
    throw new ApiError(err?.message ?? `Request failed (${res.status})`, res.status, err?.errors ?? []);
  }
  return res.json() as Promise<T>;
}

export const apiGet = <T>(path: string) => request<T>("GET", path);
export const apiSend = <T>(method: "POST" | "PATCH", path: string, body?: unknown) =>
  request<T>(method, path, body ?? {});
export const apiDelete = <T>(path: string) => request<T>("DELETE", path);

// Builds "?a=1&b=2", skipping empty values
export function qs(params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}