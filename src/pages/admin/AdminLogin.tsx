import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../data/seedCatalog';

type LoginMode = 'login' | 'reset' | 'gmail-password';

const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/witty-agility-4k4jk/authentication/providers';

export function AdminLogin() {
  const {
    user,
    isAdmin,
    authLoading,
    signInWithEmail,
    signInWithGoogle,
    sendPasswordReset,
    resendVerificationEmail,
    createOrUpdatePasswordWithGmail,
    logout,
  } = useAuth();

  usePageMeta(
    'Admin Login – POONCH COLLECTIONS',
    'Authorized store owner login portal for POONCH COLLECTIONS.'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<LoginMode>('login');
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [needsConsoleEnable, setNeedsConsoleEnable] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  if (!authLoading && user && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setNeedsConsoleEnable(false);
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (
        msg.includes('auth/invalid-credential') ||
        msg.includes('auth/wrong-password') ||
        msg.includes('auth/user-not-found')
      ) {
        setError(
          'Invalid admin email or password. If you usually sign in with Google, click "Create / Set Password with Gmail" below first.'
        );
      } else if (msg.includes('auth/too-many-requests')) {
        setError('Too many failed login attempts. Please wait a moment or reset your password.');
      } else if (msg.includes('auth/operation-not-allowed')) {
        setNeedsConsoleEnable(true);
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Enable Email/Password there or sign in with your authorized owner Google account below.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setNeedsConsoleEnable(false);
    if (!resetEmail.trim()) {
      setError('Enter your authorized admin email address.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(resetEmail);
      setInfoMsg(
        'If an account exists for that email, a Firebase password reset link has been sent.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePasswordWithGmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setNeedsConsoleEnable(false);

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please enter the same password twice.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createOrUpdatePasswordWithGmail(newPassword);
      setInfoMsg(
        `Password ${res.mode === 'linked' ? 'created and linked' : 'updated'} for ${res.email}. Redirecting to Admin Dashboard...`
      );
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create password with Gmail.';
      if (
        msg.includes('operation-not-allowed') ||
        msg.includes('Email/Password authentication is currently disabled')
      ) {
        setNeedsConsoleEnable(true);
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setInfoMsg('');
    setNeedsConsoleEnable(false);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    setInfoMsg('');
    try {
      await resendVerificationEmail();
      setInfoMsg('Verification email sent. Check your inbox and reload this page once verified.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send verification email.');
    }
  };

  if (user && !isAdmin) {
    return (
      <main className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#E6DEC8] p-8 space-y-5">
          <div className="flex items-center gap-3 text-[#A6823D]">
            <Lock className="w-6 h-6" />
            <h1 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              {!user.emailVerified ? 'Email Verification Required' : 'Unauthorized Account'}
            </h1>
          </div>

          <p className="text-sm text-[#57534E] leading-relaxed">
            Signed in as <strong className="text-[#0E0E0E]">{user.email}</strong> (UID:{' '}
            <code className="text-xs bg-[#FAF7F2] px-1.5 py-0.5 break-all">{user.uid}</code>).
          </p>

          {!user.emailVerified ? (
            <div className="p-4 bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-3">
              <p>
                Firestore security rules require verified email authentication before granting admin access.
              </p>
              <button
                type="button"
                onClick={handleResendVerification}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0E0E0E] text-white font-medium cursor-pointer"
              >
                <MailCheck className="w-3.5 h-3.5" />
                Send Verification Email
              </button>
            </div>
          ) : (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3.5">
              This account is not authorized as the store owner. Only the provisioned owner Gmail ({BOOTSTRAPPED_ADMIN_EMAIL}) or an authorized admin account can access the dashboard.
            </p>
          )}

          {infoMsg && <p className="text-xs text-[#A6823D]">{infoMsg}</p>}
          {error && <p className="text-xs text-red-700">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            <Link to="/" className="text-xs text-[#57534E] hover:text-[#0E0E0E] underline">
              Return to Storefront
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#0E0E0E] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-[#E6DEC8] p-8 sm:p-10">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#57534E] hover:text-[#0E0E0E] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Storefront
        </Link>

        <div className="mb-6">
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
            POONCH COLLECTIONS
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0E0E0E] mt-1">
            {mode === 'reset'
              ? 'Reset Admin Password'
              : mode === 'gmail-password'
                ? 'Create Password with Gmail'
                : 'Store Owner Login'}
          </h1>
          <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">
            {mode === 'reset'
              ? 'Enter your owner Gmail address to receive a Firebase password reset link.'
              : mode === 'gmail-password'
                ? `Verify your authorized Gmail (${BOOTSTRAPPED_ADMIN_EMAIL}) with Google to create or update your Email & Password admin login.`
                : 'Protected administration access. Sign in with your owner Gmail or set a password for Gmail + Password access.'}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {needsConsoleEnable && (
              <div className="pt-2 border-t border-red-200 text-[11px] text-red-900 space-y-1.5">
                <p className="font-semibold">How to enable Email/Password login in Firebase:</p>
                <ol className="list-decimal list-inside space-y-0.5">
                  <li>Open Firebase Console Authentication Providers.</li>
                  <li>Click &ldquo;Add new provider&rdquo; → select &ldquo;Email/Password&rdquo; → Enable → Save.</li>
                  <li>Return here and retry &ldquo;Verify Gmail &amp; Save Password&rdquo;.</li>
                </ol>
                <a
                  href={FIREBASE_AUTH_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block underline font-semibold text-red-950"
                >
                  Open Firebase Authentication Providers →
                </a>
              </div>
            )}
          </div>
        )}

        {infoMsg && (
          <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {mode === 'reset' ? (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                Owner Gmail Address
              </label>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#0E0E0E] text-white text-sm font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Sending Reset Link...' : 'Send Password Reset Email'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfoMsg('');
                setNeedsConsoleEnable(false);
              }}
              className="w-full text-center text-xs text-[#57534E] hover:text-[#0E0E0E] underline cursor-pointer"
            >
              Back to Sign In
            </button>
          </form>
        ) : mode === 'gmail-password' ? (
          <form onSubmit={handleCreatePasswordWithGmail} className="space-y-4">
            <div className="p-3 bg-[#FAF7F2] border border-[#E6DEC8] text-xs text-[#44403C]">
              Authorized Owner Gmail:{' '}
              <strong className="text-[#0E0E0E]">{BOOTSTRAPPED_ADMIN_EMAIL}</strong>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                New Admin Password (min. 8 characters)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter strong password"
                  className="w-full px-3.5 py-2.5 pr-10 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                Confirm New Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#0E0E0E] text-white text-sm font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              {submitting ? 'Verifying Gmail & Saving...' : 'Verify Gmail & Save Password'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfoMsg('');
                setNeedsConsoleEnable(false);
              }}
              className="w-full text-center text-xs text-[#57534E] hover:text-[#0E0E0E] underline cursor-pointer"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                  Admin Gmail / Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#0E0E0E]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email || BOOTSTRAPPED_ADMIN_EMAIL);
                      setMode('reset');
                      setError('');
                      setInfoMsg('');
                      setNeedsConsoleEnable(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#A6823D] hover:text-[#0E0E0E] cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 pr-10 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#0E0E0E] text-white text-sm font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Signing In...' : 'Sign In with Email & Password'}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="flex-1 h-px bg-[#E6DEC8]" />
              <span className="text-[11px] text-[#78716C] uppercase tracking-wider">or</span>
              <div className="flex-1 h-px bg-[#E6DEC8]" />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 bg-[#FAF7F2] border border-[#D6CFC2] text-[#0E0E0E] text-xs font-semibold hover:border-[#0E0E0E] transition-colors cursor-pointer"
              >
                Continue with Owner Google Account
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setMode('gmail-password');
                  setError('');
                  setInfoMsg('');
                  setNeedsConsoleEnable(false);
                }}
                className="w-full py-2.5 px-4 bg-white border border-[#C5A059] text-[#A6823D] text-xs font-semibold hover:bg-[#FAF7F2] hover:text-[#0E0E0E] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Create / Set Password with Gmail
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
