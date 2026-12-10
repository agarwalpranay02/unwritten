'use client';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Smartphone, X } from 'lucide-react';
import type { Answer } from '@/engine/types';
import { cloudEnabled, fetchInterviewAnswers, openInterview, setInterviewOpen } from '@/lib/cloud';
import { db, type Pack } from '@/lib/db';
import { mergeAnswers } from '@/lib/packs';
import { AuthDialog, useCloudUser } from './CloudShare';

const POLL_MS = 4000;

/**
 * Lets the expert answer on their own phone. The studio opens an interview on the
 * Amplify backend, shows a link and QR code, and pulls new answers in as they arrive.
 */
export function RemoteInterview({ pack, toast, active }: { pack: Pack; toast: (m: string) => void; active: boolean }) {
  const { user, setUser } = useCloudUser();
  const [auth, setAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const iid = pack.interviewId;
  const url = iid && typeof location !== 'undefined' ? `${location.origin}/i/?id=${iid}` : null;
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  });

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#26231F', light: '#FDFCF9' } }).then(setQr, () => setQr(null));
  }, [url]);

  // Pull answers from the expert's phone while the studio is open on Teach.
  useEffect(() => {
    if (!iid || !active || !cloudEnabled) return;
    let stop = false;
    const tick = async () => {
      try {
        const incoming = (await fetchInterviewAnswers(iid)) as Answer[];
        const added = await mergeAnswers(pack.id, incoming);
        if (!stop) setLive(true);
        if (added && !stop) toastRef.current(added === 1 ? `New answer from ${pack.mentorName}’s phone.` : `${added} new answers from ${pack.mentorName}’s phone.`);
      } catch {
        if (!stop) setLive(false);
      }
    };
    void tick();
    const t = setInterval(tick, POLL_MS);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [iid, active, pack.id, pack.mentorName]);

  if (!cloudEnabled) return null;

  async function start() {
    if (!user) return setAuth(true);
    setBusy(true);
    setErr(null);
    try {
      const id = await openInterview(pack);
      await db.packs.update(pack.id, { interviewId: id });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function close() {
    if (!iid) return;
    setBusy(true);
    try {
      await setInterviewOpen(iid, false);
      await db.packs.update(pack.id, { interviewId: undefined });
      toast('Link closed. The answers already sent stay in this pack.');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Smartphone size={18} aria-hidden /> Let {pack.mentorName} answer on their phone
      </h2>
      {!iid ? (
        <>
          <p className="sub" style={{ marginTop: 0 }}>
            Send a link. {pack.mentorName} taps through cards on their own phone, no account needed, and the answers appear here as they go.
          </p>
          <button className="btn btn-small btn-yellow" onClick={start} disabled={busy}>
            {busy ? 'Opening…' : 'Create an interview link'}
          </button>
        </>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center' }}>
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`QR code for ${pack.mentorName}’s interview link`} width={112} height={112} style={{ borderRadius: 10, border: '1px solid var(--line)' }} />
            )}
            <div style={{ display: 'grid', gap: '0.4rem', minWidth: 0 }}>
              <span className="pill" style={{ justifySelf: 'start' }}>
                <i aria-hidden style={{ background: live ? 'var(--success)' : 'transparent' }} /> {live ? 'Listening for answers' : 'Connecting…'}
              </span>
              <span className="sub" style={{ overflowWrap: 'anywhere' }}>{url?.replace(/^https?:\/\//, '')}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              className="btn btn-small"
              onClick={() => url && navigator.clipboard?.writeText(url).then(() => toast('Link copied. Send it to ' + pack.mentorName + '.'))}
            >
              <Copy size={14} aria-hidden /> Copy link
            </button>
            <button className="btn btn-small btn-quiet" onClick={close} disabled={busy}>
              <X size={14} aria-hidden /> Close the link
            </button>
          </div>
        </div>
      )}
      {err && (
        <p role="alert" style={{ color: 'var(--danger)', marginBottom: 0 }}>
          {err}
        </p>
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
    </div>
  );
}
