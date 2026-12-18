import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import {
  AIET_CAMPUS_ALT,
  AIET_CAMPUS_SRC,
  AIET_LOGO_ALT,
  AIET_LOGO_SRC,
  INSTITUTION_NAME,
  PORTAL_NAME,
} from '../constants/branding';
import { DEMO_TEACHER_EMAIL, DEMO_TEACHER_PASSWORD } from '../data/seedData';
import { useAppData } from '../hooks/useAppData';
import { validateEmail, validateName, validatePassword } from '../utils/validation';

export function AuthPage() {
  const { login, signup, theme, toggleTheme } = useAppData();
  const [mode, setMode] = useState<'login' | 'signup'>('login');

  const [name, setName] = useState('');
  const [email, setEmail] = useState(DEMO_TEACHER_EMAIL);
  const [password, setPassword] = useState(DEMO_TEACHER_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setFieldErrors({});
    setFormError(null);
    if (nextMode === 'signup') {
      setName('');
      setEmail('');
      setPassword('');
    } else {
      setEmail(DEMO_TEACHER_EMAIL);
      setPassword(DEMO_TEACHER_PASSWORD);
    }
  };

  const handleUseDemo = () => {
    setMode('login');
    setEmail(DEMO_TEACHER_EMAIL);
    setPassword(DEMO_TEACHER_PASSWORD);
    setFieldErrors({});
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nextErrors: { name?: string; email?: string; password?: string } = {};
    if (mode === 'signup') {
      const nameErr = validateName(name, 'Full name');
      if (nameErr) nextErrors.name = nameErr;
    }
    const emailErr = validateEmail(email);
    if (emailErr) nextErrors.email = emailErr;

    const passErr = validatePassword(password);
    if (passErr) nextErrors.password = passErr;

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result =
      mode === 'login' ? login(email, password) : signup(name, email, password);

    if (!result.success) {
      setFormError(result.error || 'Authentication failed.');
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-950 px-4 py-10 text-slate-900 sm:px-6 dark:text-slate-100">
      {/* Full-page Campus Photo Background */}
      <img
        src={AIET_CAMPUS_SRC}
        alt={AIET_CAMPUS_ALT}
        decoding="async"
        className="fixed inset-0 h-full w-full object-cover object-center"
      />

      {/* Soft Dark Gradient Overlay for Card & Text Readability */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-gradient-to-br from-slate-950/75 via-slate-900/60 to-slate-950/85"
      />

      {/* Theme Toggle */}
      <div className="fixed right-4 top-4 z-20 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-slate-900/60 text-white backdrop-blur-md transition-colors hover:bg-slate-900/80 focus-visible:outline-2 focus-visible:outline-white"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Centered Frosted-Glass Login / Signup Card */}
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/40 bg-white/90 p-6 shadow-2xl backdrop-blur-md sm:p-8 dark:border-slate-700/70 dark:bg-slate-900/90">
        {/* Institutional Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-xs">
            <img
              src={AIET_LOGO_SRC}
              alt={AIET_LOGO_ALT}
              decoding="async"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="mt-3.5 font-display text-lg font-bold leading-snug tracking-tight text-slate-900 sm:text-xl dark:text-slate-100 [text-wrap:balance]">
            {INSTITUTION_NAME}
          </h1>
          <p className="mt-1 text-xs font-medium tracking-wide text-teal-800 dark:text-teal-300">
            {PORTAL_NAME} · Teacher Portal
          </p>
        </div>

        {/* Segmented Mode Switch */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => switchMode('login')}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Create account
          </button>
        </div>

        <div className="mt-5">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {mode === 'login' ? 'Teacher Sign In' : 'Create Teacher Account'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login'
              ? 'Access class rosters, daily attendance logs, and intervention records.'
              : 'Register your AIET faculty account to start tracking attendance.'}
          </p>
        </div>

          {formError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                  }}
                  placeholder="e.g., Rajeshwari Iyer"
                  className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    fieldErrors.name
                      ? 'border-red-400 focus:ring-red-500/30'
                      : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                  }`}
                />
                {fieldErrors.name && (
                  <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                    {fieldErrors.name}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                School email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
                placeholder="name@school.edu.in"
                className={`mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                  fieldErrors.email
                    ? 'border-red-400 focus:ring-red-500/30'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password)
                      setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder="Minimum 8 characters"
                  className={`block w-full rounded-lg border bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                    fieldErrors.password
                      ? 'border-red-400 focus:ring-red-500/30'
                      : 'border-slate-300 focus:border-teal-600 focus:ring-teal-600/20 dark:border-slate-700'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="mt-2 w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-700"
            >
              {mode === 'login' ? 'Sign in to workspace' : 'Create teacher account'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                <p className="font-medium text-slate-700 dark:text-slate-300">Demo teacher account</p>
                <p className="font-mono mt-0.5">{DEMO_TEACHER_EMAIL}</p>
              </div>
              <button
                type="button"
                onClick={handleUseDemo}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Use demo account
              </button>
            </div>
          </div>
        </div>

        <p className="relative z-10 mt-5 text-center text-xs text-white/85 drop-shadow-xs">
          {INSTITUTION_NAME} · {PORTAL_NAME}
        </p>
      </div>
  );
}
