'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fitModel } from '@/engine/model';
import { extractRules } from '@/engine/rules';
import { templateById } from '@/engine/templates';
import type { Answer, Schema } from '@/engine/types';
import { cloudEnabled, fetchShared, type CloudRow } from '@/lib/cloud';
import { db, newId } from '@/lib/db';
import { Wordmark } from './Logo';
import { JudgmentMap, MapLegend, defaultAxes } from './JudgmentMap';
import { RuleCards } from './studio/Rulebook';

export function SharedPack() {
  const [row, setRow] = useState<CloudRow | null>(null);
  const [state, setState] = useState<'loading' | 'missing' | 'error' | 'ok'>('loading');
  const [err, setErr] = useState('');
  const router = useRouter();

  useEffect(() => {
    const load = async () => {
      const id = new URLSearchParams(location.search).get('id');
      if (!id || !cloudEnabled) return setState('missing');
      try {
        const r = await fetchShared(id);
        setRow(r);
        setState(r ? 'ok' : 'missing');
      } catch (e) {
        setErr((e as Error).message);
        setState('error');
      }
    };
    void load();
  }, []);

  const schema = row?.pack.schema as Schema | undefined;
  const answers = useMemo(() => (row?.pack.answers ?? []) as Answer[], [row]);
  const model = useMemo(() => (schema ? fitModel(schema, answers) : null), [schema, answers]);
  const rules = useMemo(() => (schema && model ? extractRules(schema, model.explainer, answers) : []), [schema, model, answers]);

  async function copyToStudio() {
    if (!row || !schema) return;
    const now = Date.now();
    const id = newId();
    await db.packs.add({ id, mentorName: row.mentor_name, schema, answers, templateId: row.pack.templateId, createdAt: now, updatedAt: now });
    localStorage.setItem('unwritten:last-pack', id);
    router.push('/studio/#test');
  }

  return (
    <div>
      <header className="topbar">
        <Link href="/" style={{ textDecoration: 'none' }} aria-label="Unwritten home">
          <Wordmark size={30} />
        </Link>
        <nav>
          <Link className="btn btn-quiet" href="/studio/">
            Open the studio
          </Link>
        </nav>
      </header>
      <main className="section" style={{ paddingTop: '2rem' }}>
        {state === 'loading' && <p className="sub">Opening the rulebook…</p>}
        {state === 'missing' && (
          <div className="empty">
            This link doesn’t point to a shared rulebook. It may have been mistyped, or its owner stopped sharing it.{' '}
            <Link href="/studio/">Open the studio</Link> to make your own.
          </div>
        )}
        {state === 'error' && (
          <div className="empty" role="alert">
            Couldn’t load this rulebook: {err}. Check your connection and reload the page.
          </div>
        )}
        {state === 'ok' && row && schema && model && (
          <div style={{ display: 'grid', gap: '2rem' }}>
            <div>
              <h1 style={{ fontSize: 'var(--step-3)', margin: 0, lineHeight: 1.1, letterSpacing: '-0.02em' }}>
                {row.mentor_name}’s rulebook: {schema.title.toLowerCase()}
              </h1>
              <p style={{ color: 'var(--ink-2)', fontSize: 'var(--step-1)', maxWidth: '44rem' }}>
                {schema.question} Learned from {answers.length} answered cards
                {row.pack.templateId ? ` (a simulated ${templateById(row.pack.templateId)?.schema.role.toLowerCase() ?? 'mentor'})` : ''}. Updated{' '}
                {new Date(row.updated_at).toLocaleDateString()}.
              </p>
              <button className="btn btn-primary" onClick={copyToStudio}>
                Take the successor test
              </button>
            </div>
            <RuleCards schema={schema} rules={rules} answers={answers} />
            {answers.length >= 2 && (
              <section className="panel" style={{ maxWidth: '44rem' }}>
                <h2>The judgment map</h2>
                <JudgmentMap schema={schema} model={model} anchor={schema.baseline} xKey={defaultAxes(schema)[0]} yKey={defaultAxes(schema)[1]} steps={20} />
                <div style={{ marginTop: '0.75rem' }}>
                  <MapLegend schema={schema} />
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
