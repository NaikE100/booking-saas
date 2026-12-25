'use client';

import { useState } from 'react';
import { ArrowUpRight, LoaderCircle } from 'lucide-react';
import type { AccountRole } from '@/lib/domain';

export default function SignInButton({ role, returnTo }: { role: AccountRole; returnTo: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function startSignIn() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, returnTo, origin: window.location.origin }),
      });
      const result = await response.json() as { authorizationUrl?: string; error?: string };
      if (!response.ok || !result.authorizationUrl) throw new Error(result.error || 'Sign-in could not start. Please try again.');
      window.location.assign(result.authorizationUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-in could not start. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="sign-in-action">
      <button className="button button--primary button--wide" type="button" disabled={busy} onClick={startSignIn}>
        {busy ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : <ArrowUpRight size={18} aria-hidden="true" />}
        {busy ? 'Connecting securely…' : 'Continue with Manus'}
      </button>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </div>
  );
}
