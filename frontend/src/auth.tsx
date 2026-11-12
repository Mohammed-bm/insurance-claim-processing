import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, post, setToken, getToken, setUnauthorizedHandler } from "./api";
import type { User } from "./types";

interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = () => { setToken(null); setUser(null); };

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!getToken()) { setLoading(false); return; }
    api<User>("/api/auth/me")
      .then(setUser)
      .catch(logout)
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    // OAuth2 form: the field is called "username" but holds the email
    const form = new URLSearchParams({ username: email, password });
    const { access_token } = await post<{ access_token: string }>("/api/auth/login", form);
    setToken(access_token);
    setUser(await api<User>("/api/auth/me"));
  };

  const register = async (email: string, password: string, fullName: string) => {
    await post("/api/auth/register",
      JSON.stringify({ email, password, full_name: fullName || null }), true);
    await login(email, password);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}