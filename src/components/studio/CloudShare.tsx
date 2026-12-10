'use client';
import { useEffect, useState } from 'react';
import { Cloud, Link2, LogOut } from 'lucide-react';
import { cloudEnabled, currentUser, savePack, signIn, signOut, signUp } from '@/lib/cloud';
import { db, type Pack } from '@/lib/db';
import { Dialog } from '../ui';

export function useCloudUser() {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [ready, setReady] = useState(!cloudEnabled);
  useEffect(() => {
    if (!cloudEnabled) return;
    currentUser()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);
  return { user, setUser, ready };
}

export function AuthDialog({ onDone, onClose }: { onDone: (u: { id: string; email?: string }) => void; onClose: () => void }) {
  const [mode, setMode] = useState<'in' | 'up'>('up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      if (mode === 'up') await signUp(email, password, name || email.split('@')[0]);
      else await signIn(email, password);
      const u = await currentUser();
      if (u) onDone(u);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={mode === 'up' ? 'Create an account to share' : 'Sign in'} onClose={onClose}>
      <p style={{ color: 'var(--ink-2)', marginTop: 0 }}>
        Packs stay in this browser until you share one. Sharing saves it to your account and gives you a read-only link anyone can open.
      </p>
      <form onSubmit={submit} style={{ display: 'grid', gap: '0.75rem' }}>
        {mode === 'up' && (
          <div className="field">
            <label htmlFor="au-name">Your name</label>
            <input id="au-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
        )}
        <div className="field">
          <label htmlFor="au-email">Email</label>
          <input id="au-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="au-pw">Password</label>
          <input
            id="au-pw"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
          />
        </div>
        {err && (
          <p role="alert" style={{ color: 'var(--danger)', margin: 0 }}>
            {err}
          </p>
        )}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={busy}>
            {mode === 'up' ? 'Create account' : 'Sign in'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setMode(mode === 'up' ? 'in' : 'up')}>
            {mode === 'up' ? 'I have an account' : 'Create an account instead'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function CloudShare({ pack }: { pack: Pack }) {
  const { user, setUser } = useCloudUser();
  const [auth, setAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!cloudEnabled) {
    return (
      <span className="sub" style={{ alignSelf: 'center' }}>
        Share links work on the hosted version.
      </span>
    );
  }

  async function share() {
    if (!user) {
      setAuth(true);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const id = await savePack(pack);
      await db.packs.update(pack.id, { cloudId: id });
      const url = `${location.origin}/p/?id=${id}`;
      setLink(url);
      await navigator.clipboard?.writeText(url).catch(() => {});
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="btn btn-small btn-primary" onClick={share} disabled={busy}>
        <Cloud size={15} aria-hidden /> {pack.cloudId ? 'Update the share link' : 'Share a read-only link'}
      </button>
      {user && (
        <button className="btn btn-small btn-quiet" onClick={() => signOut().then(() => setUser(null))} title={user.email}>
          <LogOut size={15} aria-hidden /> Sign out
        </button>
      )}
      {link && (
        <span className="chip" style={{ color: 'var(--a1)' }}>
          <Link2 size={14} aria-hidden /> Link copied:{' '}
          <a href={link} target="_blank" rel="noreferrer">
            {link.replace(/^https?:\/\//, '')}
          </a>
        </span>
      )}
      {err && (
        <span role="alert" style={{ color: 'var(--danger)' }}>
          {err}
        </span>
      )}
      {auth && (
        <AuthDialog
          onClose={() => setAuth(false)}
          onDone={(u) => {
            setUser(u);
            setAuth(false);
          }}
        />
      )}
    </>
  );
}
