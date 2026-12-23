import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiGet, apiSend, setUnauthorizedHandler } from "../services/api";
import type { AuthUser } from "../types";
import { AuthContext, type AuthState, type RegisterInput } from "./authContext";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await apiGet<{ data: AuthUser }>("/auth/me");
      setUser(res.data);
    } catch {
      setUser(null); // not signed in (or the API is unreachable)
    }
  }, []);

  // On first load, ask the server whether our cookie is still a valid session
  useEffect(() => {
    let cancelled = false;
    apiGet<{ data: AuthUser }>("/auth/me")
      .then((res) => !cancelled && setUser(res.data))
      .catch(() => undefined) // 401 = simply not signed in
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  // Any later 401 from the API means the session ended: drop back to the login screen
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      refresh,
      async login(email, password, rememberMe) {
        const res = await apiSend<{ data: AuthUser }>("POST", "/auth/login", { email, password, rememberMe });
        setUser(res.data);
        return res.data;
      },
      async register(input: RegisterInput) {
        const res = await apiSend<{ data: AuthUser }>("POST", "/auth/register", input);
        setUser(res.data);
        return res.data;
      },
      async logout() {
        try {
          await apiSend("POST", "/auth/logout");
        } finally {
          setUser(null);
        }
      },
    }),
    [user, loading, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
