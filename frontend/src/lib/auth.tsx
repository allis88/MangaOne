"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getMe, login as apiLogin, logout as apiLogout, register as apiRegister, verifyTwoFactor } from "./api";
import type { LoginResponse, Role, User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  // These return the API's answer. "ok" = logged in; otherwise the login page shows the 2FA step.
  login: (username: string, password: string) => Promise<LoginResponse>;
  register: (username: string, displayName: string, password: string) => Promise<LoginResponse>;
  verifyCode: (pendingToken: string, code: string) => Promise<LoginResponse>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;   // after editing your profile
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On page load: ask the API who is logged in (based on the cookie).
  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => active && setUser(me))
      .catch(() => active && setUser(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const handle = useCallback((response: LoginResponse) => {
    if (response.status === "ok") setUser(response.user);
    return response;
  }, []);

  const login = useCallback(
    async (username: string, password: string) => handle(await apiLogin(username, password)),
    [handle],
  );

  const register = useCallback(
    async (username: string, displayName: string, password: string) =>
      handle(await apiRegister(username, displayName, password)),
    [handle],
  );

  const verifyCode = useCallback(
    async (pendingToken: string, code: string) => handle(await verifyTwoFactor(pendingToken, code)),
    [handle],
  );

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, verifyCode, logout, setUser }),
    [user, loading, login, register, verifyCode, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

// Where each role lands after logging in.
// Everyone lands on the manga page after login; role tools live in the avatar menu
export const HOME = "/library";

export const canPublish = (user: User | null) => user?.role === "publisher" || user?.role === "admin";

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
