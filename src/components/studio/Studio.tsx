'use client';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, FlaskConical, GitCompare, GraduationCap, Grid3x3, Layers, PenLine } from 'lucide-react';
import { fitModel } from '@/engine/model';
import { db } from '@/lib/db';
import { ensureStarter } from '@/lib/packs';
import { Wordmark } from '../Logo';
import { Toast, useToast } from '../ui';
import { Teach } from './Teach';
import { MapView } from './MapView';
import { Rulebook } from './Rulebook';
import { Successor } from './Successor';
import { Lab } from './Lab';
import { Packs } from './Packs';
import { Compare } from './Compare';

const VIEWS = [
  { id: 'teach', label: 'Teach', icon: PenLine, title: (m: string) => `Teach Unwritten how ${m} decides`, sub: 'Answer each card the way you would on an ordinary day. Unwritten picks the next card to learn the most from your answer.' },
  { id: 'map', label: 'Map', icon: Grid3x3, title: (m: string) => `${m}’s judgment map`, sub: 'What they would do across two details at once. Click a square to see the smallest change that would flip the call.' },
  { id: 'rules', label: 'Rulebook', icon: BookOpen, title: (m: string) => `${m}’s rulebook`, sub: 'The answers, condensed into plain rules a newcomer can read. Every rule shows how many answers back it.' },
  { id: 'test', label: 'Successor test', icon: GraduationCap, title: (m: string) => `Can someone else decide like ${m}?`, sub: 'A short test for whoever takes over, scored against the rulebook, with coaching on what they missed.' },
  { id: 'compare', label: 'Compare', icon: GitCompare, title: (m: string) => `Where ${m} and another expert disagree`, sub: 'Two people, the same decision. See how often they agree and exactly where they don’t.' },
  { id: 'lab', label: 'Lab', icon: FlaskConical, title: () => 'Lab', sub: 'Check the method itself against simulated mentors whose rules are known.' },
  { id: 'packs', label: 'Packs', icon: Layers, title: () => 'Packs', sub: 'One pack per expert and decision. Packs are stored in this browser until you share one.' },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];

const LAST = 'unwritten:last-pack';

function subscribeHash(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export function Studio() {
  const hash = useSyncExternalStore(subscribeHash, () => location.hash.slice(1), () => '');
  const view: ViewId = VIEWS.some((v) => v.id === hash) ? (hash as ViewId) : 'teach';
  const [packId, setPackId] = useState<string | null>(null);
  const [toastMsg, toast] = useToast();

  useEffect(() => {
    (async () => {
      let id: string | null = null;
      try {
        id = localStorage.getItem(LAST);
      } catch {}
      const exists = id ? await db.packs.get(id) : undefined;
      if (exists) setPackId(exists.id);
      else setPackId((await ensureStarter()).id);
    })();
  }, []);

  const go = useCallback((v: ViewId) => {
    history.replaceState(null, '', `#${v}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    window.scrollTo({ top: 0 });
  }, []);
  const open = useCallback(
    (id: string) => {
      setPackId(id);
      try {
        localStorage.setItem(LAST, id);
      } catch {}
      go('teach');
    },
    [go],
  );

  const packs = useLiveQuery(() => db.packs.orderBy('updatedAt').reverse().toArray(), []);
  const pack = useLiveQuery(() => (packId ? db.packs.get(packId) : undefined), [packId]);
  const model = useMemo(() => (pack ? fitModel(pack.schema, pack.answers) : null), [pack]);



  const meta = VIEWS.find((v) => v.id === view)!;

  return (
    <div className="studio">
      <aside className="rail">
        <Link href="/" aria-label="Unwritten home" style={{ textDecoration: 'none', padding: '0 0.4rem' }}>
          <Wordmark size={28} />
        </Link>
        {pack && (
          <button className="pack-switch" onClick={() => go('packs')} style={{ textAlign: 'left', color: 'inherit', font: 'inherit', cursor: 'pointer' }}>
            <span className="avatar" aria-hidden>
              {pack.mentorName.slice(0, 1).toUpperCase()}
            </span>
            <div className="mentor">{pack.mentorName}</div>
            <div className="title">{pack.schema.title}</div>
            <div className="sub" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>Switch pack</div>
          </button>
        )}
        <nav aria-label="Studio">
          {VIEWS.map((v) => (
            <button key={v.id} aria-current={view === v.id ? 'page' : undefined} onClick={() => go(v.id)}>
              <v.icon size={18} aria-hidden />
              {v.label}
              {v.id === 'teach' && pack && <span className="count">{pack.answers.length}</span>}
            </button>
          ))}
        </nav>
        <div style={{ marginTop: 'auto', fontSize: '0.8rem', color: 'var(--ink-3)', padding: '0 0.4rem' }}>
          <Link href="/method/">How it works</Link>
        </div>
      </aside>

      <main className="main" id="main">
        <header className="main-head">
          <div>
            <h1>{meta.title(pack?.mentorName ?? '…')}</h1>
            <p>{meta.sub}</p>
          </div>
          <span className="pill" title="Packs and answers are stored in this browser. Nothing is uploaded unless you share a link.">
            <i aria-hidden /> Stored on this device
          </span>
        </header>
        {!pack || !model || !packs ? (
          <p className="sub">Opening your studio…</p>
        ) : view === 'teach' ? (
          <Teach pack={pack} model={model} toast={toast} />
        ) : view === 'map' ? (
          <MapView pack={pack} model={model} />
        ) : view === 'rules' ? (
          <Rulebook pack={pack} model={model} toast={toast} />
        ) : view === 'test' ? (
          <Successor pack={pack} model={model} />
        ) : view === 'compare' ? (
          <Compare pack={pack} model={model} packs={packs} onOpen={open} />
        ) : view === 'lab' ? (
          <Lab defaultTemplate={pack.templateId} />
        ) : (
          <Packs packs={packs} current={pack.id} onOpen={open} toast={toast} />
        )}
      </main>
      <Toast msg={toastMsg} />
    </div>
  );
}
