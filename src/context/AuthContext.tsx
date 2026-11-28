import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { authService } from '../services/authService';
import type { AdminUserRecord } from '../types/store';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  isAdmin: boolean;
  isBootstrappedAdmin: boolean;
  adminRecord: AdminUserRecord | null;
  hasPasswordLinked: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  createOrUpdatePasswordWithGmail: (
    newPassword: string
  ) => Promise<{ email: string; mode: 'linked' | 'updated' }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBootstrappedAdmin, setIsBootstrappedAdmin] = useState(false);
  const [adminRecord, setAdminRecord] = useState<AdminUserRecord | null>(null);
  const [hasPasswordLinked, setHasPasswordLinked] = useState(false);

  useEffect(() => {
    const unsubscribe = authService.subscribe(async (currentUser) => {
      setUser(currentUser);
      setHasPasswordLinked(authService.hasPasswordProvider(currentUser));
      if (!currentUser) {
        setIsAdmin(false);
        setIsBootstrappedAdmin(false);
        setAdminRecord(null);
        setAuthLoading(false);
        return;
      }

      const result = await authService.verifyOwnerAccess(currentUser);
      setIsAdmin(result.isAdmin);
      setIsBootstrappedAdmin(result.isBootstrappedAdmin);
      setAdminRecord(result.adminRecord);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    await authService.signInWithEmail(email, password);
  };

  const signInWithGoogle = async () => {
    await authService.signInWithGoogle();
  };

  const sendPasswordReset = async (email: string) => {
    await authService.sendPasswordReset(email);
  };

  const resendVerificationEmail = async () => {
    await authService.resendVerification();
  };

  const createOrUpdatePasswordWithGmail = async (newPassword: string) => {
    const res = await authService.createOrUpdatePasswordWithGmail(newPassword);
    setHasPasswordLinked(true);
    return res;
  };

  const logout = async () => {
    await authService.logout();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        isAdmin,
        isBootstrappedAdmin,
        adminRecord,
        hasPasswordLinked,
        signInWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        resendVerificationEmail,
        createOrUpdatePasswordWithGmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
