'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Compass, Eye, EyeOff } from 'lucide-react';
import {
  api,
  getSession,
  saveAccountPayload,
  saveDemoCache,
  setMemberId,
  setToken,
  type AccountPayload,
} from '@/lib/client';
import type { TripSnapshot } from '@/lib/types';
import { DotMatrixText } from './DotMatrixText';
import { SakuraRain } from './SakuraRain';
import { ThemeToggle } from './ThemeToggle';

type Mode = 'signup' | 'login';
type Availability = 'idle' | 'invalid' | 'checking' | 'available' | 'taken';

const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

function nextPath(): string {
  if (typeof window === 'undefined') return '/';
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function AuthScreen({ mode }: { mode: Mode }) {
  const router = useRouter();
  const isSignup = mode === 'signup';
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState<Availability>('idle');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (getSession()) router.replace(nextPath());
  }, [router]);

  // Check the username against the database as the user types (signup only).
  useEffect(() => {
    if (!isSignup) return;
    const value = username.trim().toLowerCase().replace(/\s+/g, '');
    if (!value) {
      setAvailability('idle');
      return;
    }
    if (!USERNAME_PATTERN.test(value)) {
      setAvailability('invalid');
      return;
    }
    setAvailability('checking');
    const timer = setTimeout(() => {
      api<{ valid: boolean; available: boolean }>(
        `/api/accounts/check?username=${encodeURIComponent(value)}`,
      )
        .then((result) =>
          setAvailability(result.available ? 'available' : 'taken'),
        )
        .catch(() => setAvailability('idle'));
    }, 400);
    return () => clearTimeout(timer);
  }, [username, isSignup]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (isSignup) {
      if (name.trim().length < 2) return setError('Enter your name');
      if (availability !== 'available')
        return setError('Choose an available username');
      if (password.length < 6)
        return setError('Password must be at least 6 characters');
    } else if (!username.trim() || !password) {
      return setError('Enter your username and password');
    }

    setBusy(true);
    try {
      const payload = isSignup
        ? { name: name.trim(), username, password }
        : { username, password };
      const result = await api<AccountPayload>(`/api/accounts/${mode}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      saveAccountPayload(result);
      router.replace(nextPath());
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const openDemo = async () => {
    setError('');
    setBusy(true);
    try {
      const result = await api<{
        tripId: string;
        joinCode: string;
        tokens: Record<string, string>;
      }>('/api/demo', { method: 'POST' });
      saveDemoCache(result.tripId, result.joinCode);
      setToken(result.tripId, result.tokens.Aman);
      const snapshot = await api<TripSnapshot>(
        `/api/trips/${result.tripId}`,
        {},
        result.tripId,
      );
      const admin = snapshot.members.find((member) => member.name === 'Aman');
      if (admin) setMemberId(result.tripId, admin.id);
      router.push(`/trips/${result.joinCode}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const usernameHint = (() => {
    if (!isSignup || availability === 'idle') return null;
    if (availability === 'invalid')
      return '3–20 letters, numbers or underscores';
    if (availability === 'checking') return 'Checking availability…';
    if (availability === 'taken') return 'That username is already taken';
    return 'Username is available';
  })();

  return (
    <main className="gate-shell">
      <SakuraRain />
      <div className="gate-card">
        <div className="auth-head">
          <span className="gate-mark" aria-hidden="true">
            <DotMatrixText
              text="TripSplit"
              size={17}
              className="gate-wordmark"
            />
          </span>
          <span className="stamp">{isSignup ? 'SIGN UP' : 'LOG IN'}</span>
        </div>

        <h1 className="auth-title">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="auth-sub">
          {isSignup
            ? 'Pick a unique username and a password. Your name, trips and expenses are saved to this account.'
            : 'Log in with your username to open every trip you created or joined.'}
        </p>

        <form onSubmit={submit} noValidate>
          {isSignup && (
            <div className="auth-field">
              <input
                className="gate-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                aria-label="Your name"
                autoComplete="name"
              />
            </div>
          )}

          <div className="auth-field">
            <input
              className="gate-input"
              value={username}
              onChange={(event) =>
                setUsername(event.target.value.toLowerCase())
              }
              placeholder="Username"
              aria-label="Username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
            />
            {usernameHint && (
              <div className="auth-hint" data-state={availability}>
                {usernameHint}
              </div>
            )}
          </div>

          <div className="auth-field auth-password">
            <input
              className="gate-input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
              aria-label="Password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              minLength={6}
            />
            <button
              type="button"
              className="gate-reveal"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff size={18} strokeWidth={1.75} />
              ) : (
                <Eye size={18} strokeWidth={1.75} />
              )}
            </button>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <div className="gate-cta auth-submit">
            <button className="gate-cta-inner" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
              <ArrowRight size={18} strokeWidth={1.75} />
            </button>
          </div>
        </form>

        <div className="gate-divider-row">
          <span>
            {isSignup ? 'Already have an account' : 'New to TripSplit?'}
          </span>
          <Link href={isSignup ? '/login' : '/signup'}>
            {isSignup ? 'Log in' : 'Sign up'}
          </Link>
        </div>

        <div className="gate-actions">
          <button
            type="button"
            className="gate-icon-btn"
            onClick={openDemo}
            disabled={busy}
            aria-label="Open demo trip"
            title="Demo trip"
          >
            <Compass size={20} strokeWidth={1.75} />
          </button>
          <ThemeToggle />
        </div>
      </div>
    </main>
  );
}
