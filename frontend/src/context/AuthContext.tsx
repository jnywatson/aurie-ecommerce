import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, setAuthSession } from '../lib/api';
import type { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (data: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<AuthUser>;
  setupInitialAdmin: (data: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: AuthUser; csrfToken?: string | null }>('/auth/me');
      setUser(res.user);
      if (res.csrfToken) {
        setAuthSession(localStorage.getItem('aurie_auth_token'), res.csrfToken);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser; token: string; csrfToken: string }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    setAuthSession(res.token, res.csrfToken);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (data: { fullName: string; email: string; phone: string; password: string }) => {
      const res = await apiRequest<{ user: AuthUser; token: string; csrfToken: string }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      );
      setAuthSession(res.token, res.csrfToken);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const setupInitialAdmin = useCallback(
    async (data: { fullName: string; email: string; password: string }) => {
      const res = await apiRequest<{ user: AuthUser; token: string; csrfToken: string }>(
        '/auth/setup-admin',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      );
      setAuthSession(res.token, res.csrfToken);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    setAuthSession(null, null);
    setUser(null);
  }, []);

  const isAdmin = Boolean(
    user && ['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(user.role)
  );

  return (
    <AuthContext.Provider
      value={{ user, loading, isAdmin, login, register, setupInitialAdmin, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
