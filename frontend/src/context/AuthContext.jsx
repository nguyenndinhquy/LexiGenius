import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, browserTimezone } from '../api';

const AuthContext = createContext(null);

// Runtime-cache name used by the service worker for API responses (see vite.config.js).
export const API_CACHE_NAME = 'lexi-api';

async function clearOfflineCache() {
  try {
    if (typeof caches !== 'undefined') await caches.delete(API_CACHE_NAME);
  } catch {
    /* Cache API unavailable */
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    setUser(null);
    // Another user may log in next on this device: drop cached data.
    queryClient.clear();
    clearOfflineCache();
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local state even if the server call fails.
    }
    clearSession();
  }, [clearSession]);

  useEffect(() => {
    window.addEventListener('lexi:unauthorized', clearSession);
    return () => window.removeEventListener('lexi:unauthorized', clearSession);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authApi.me();
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((data) => {
        if (!cancelled) setUser(data.user);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Start a session from an auth response; the previous user's cached data goes.
  const startSession = useCallback(
    (data) => {
      queryClient.clear();
      setUser(data.user);
      return data.user;
    },
    [queryClient]
  );

  const login = useCallback(
    async ({ email, password }) => startSession(await authApi.login({ email, password })),
    [startSession]
  );

  const loginDemo = useCallback(async () => startSession(await authApi.demo()), [startSession]);

  const register = useCallback(
    async ({ email, password }) =>
      startSession(await authApi.register({ email, password, timezone: browserTimezone() })),
    [startSession]
  );

  const updateProfile = useCallback(async (payload) => {
    const data = await authApi.updateMe(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      loginDemo,
      register,
      logout,
      refreshUser,
      updateProfile,
    }),
    [user, loading, login, loginDemo, register, logout, refreshUser, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
