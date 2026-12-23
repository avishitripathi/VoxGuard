import { createContext } from "react";
import type { AuthUser } from "../types";

export interface RegisterInput {
  token: string;
  name: string;
  password: string;
  confirmPassword: string;
}

export interface AuthState {
  user: AuthUser | null;
  loading: boolean; // true while we find out whether a session already exists
  login: (email: string, password: string, rememberMe: boolean) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);
