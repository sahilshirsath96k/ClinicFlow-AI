import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUser, ClinicHealthStatus } from '../shared/types';
import { authApi } from './api';

interface AuthContextValue {
  user: AuthUser | null;
  health: ClinicHealthStatus | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    dateOfBirth: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshHealth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [health, setHealth] = useState<ClinicHealthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await authApi.health();
      setHealth(h);
    } catch {
      setHealth({
        ok: false,
        mode: 'misconfigured',
        databaseConnected: false,
        geminiConfigured: false,
        geminiModel: 'gemini-3.5-flash-lite',
        timezone: 'Asia/Kolkata',
        error: 'Unable to reach ClinicFlow AI backend.',
      });
    }
  }, []);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const result = await authApi.me();
        if (active) setUser(result.user);
      } catch {
        if (active) setUser(null);
      }

      try {
        const h = await authApi.health();
        if (active) setHealth(h);
      } catch {
        if (active) {
          setHealth({
            ok: false,
            mode: 'misconfigured',
            databaseConnected: false,
            geminiConfigured: false,
            geminiModel: 'gemini-3.5-flash-lite',
            timezone: 'Asia/Kolkata',
            error: 'Unable to reach ClinicFlow AI backend.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void restoreSession();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      phone: string;
      dateOfBirth: string;
    }) => {
      const res = await authApi.register(payload);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // The local UI is cleared even if the server cannot be reached.
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, health, loading, login, register, logout, refreshHealth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
