import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import client, { registerAuthHandlers, setClientAccessToken } from '../api/client';

export interface User {
  uid?: string;
  studentId?: string;
  teacherId?: string;
  name: string;
  email?: string;
  phone?: string;
  designation?: string;
  rollNo?: string;
  department?: string;
  semester?: string;
  section?: string;
  assignedSubjects?: string[];
  photoURL?: string;
  role: 'Admin' | 'Teacher' | 'Student';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  loginAdmin: (email: string, password: string) => Promise<User>;
  loginTeacher: (teacherId: string, password: string) => Promise<User>;
  setAuthenticatedSession: (token: string, user: User) => void;
  loginStudent: (rollNo: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function clearLegacyBrowserTokens() {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    // Ignore storage access errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const clearClientSession = useCallback(() => {
    clearLegacyBrowserTokens();
    setClientAccessToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const applySession = useCallback((newToken: string, newUser: User) => {
    clearLegacyBrowserTokens();
    setClientAccessToken(newToken);
    setToken(newToken);
    setUser(newUser);
  }, []);

  // Register Axios refresh/expiration handlers
  useEffect(() => {
    registerAuthHandlers({
      onTokenRefreshed: (newToken, updatedUser) => {
        setClientAccessToken(newToken);
        setToken(newToken);
        if (updatedUser) {
          setUser(updatedUser);
        }
      },
      onSessionExpired: () => {
        clearClientSession();
      },
    });
  }, [clearClientSession]);

  // Restore & verify session via HttpOnly cookie with backend on app startup / browser refresh
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      clearLegacyBrowserTokens();
      try {
        const res = await client.get<{ authenticated: boolean; token: string; user: User }>('/auth/session');
        if (!cancelled && res.data?.authenticated && res.data?.token && res.data?.user) {
          applySession(res.data.token, res.data.user);
        } else if (!cancelled) {
          clearClientSession();
        }
      } catch {
        if (!cancelled) {
          clearClientSession();
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, [applySession, clearClientSession]);

  const loginAdmin = async (email: string, password: string): Promise<User> => {
    try {
      const response = await client.post('/admin/login', { email, password });
      const { token: receivedToken, user: receivedUser } = response.data;
      applySession(receivedToken, receivedUser);
      return receivedUser;
    } catch (error: any) {
      const msg = error.response?.data?.error || 'Admin login failed';
      throw new Error(msg);
    }
  };

  const loginTeacher = async (teacherId: string, password: string): Promise<User> => {
    try {
      const response = await client.post('/teacher/login', { teacherId, password });
      const { token: receivedToken, user: receivedUser } = response.data;
      applySession(receivedToken, receivedUser);
      return receivedUser;
    } catch (error: any) {
      const msg = error.response?.data?.error || error.response?.data?.reason || 'Teacher login failed';
      throw new Error(msg);
    }
  };

  const setAuthenticatedSession = (newToken: string, newUser: User) => {
    applySession(newToken, newUser);
  };

  const loginStudent = async (rollNo: string, password: string): Promise<User> => {
    try {
      const response = await client.post('/students/login', { rollNo, password });
      const { token: receivedToken, user: receivedUser } = response.data;
      applySession(receivedToken, receivedUser);
      return receivedUser;
    } catch (error: any) {
      const msg = error.response?.data?.error || 'Student login failed';
      throw new Error(msg);
    }
  };

  const logout = async () => {
    try {
      await client.post('/auth/logout');
    } catch {
      // Always clear local session even if server logout fails
    } finally {
      clearClientSession();
    }
  };

  const refreshUser = async () => {
    try {
      const res = await client.get<{ authenticated: boolean; token: string; user: User }>('/auth/session');
      if (res.data?.authenticated && res.data?.token && res.data?.user) {
        applySession(res.data.token, res.data.user);
      } else {
        clearClientSession();
      }
    } catch (error) {
      console.error('Failed to refresh session:', error);
      clearClientSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        loading,
        loginAdmin,
        loginTeacher,
        setAuthenticatedSession,
        loginStudent,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
