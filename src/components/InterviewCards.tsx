'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { fitModel } from '@/engine/model';
import { nextCard } from '@/engine/query';
import { cardLines } from '@/engine/describe';
import { hashString } from '@/engine/rng';
import { scenarioKey } from '@/engine/scenario';
import type { Answer, Schema } from '@/engine/types';
import { cloudEnabled, fetchInterview, fetchInterviewAnswers, sendInterviewAnswer } from '@/lib/cloud';
import { newId } from '@/lib/db';
import { LogoMark } from './Logo';
import { fillOf, toneOf } from './ui';

const ENOUGH = 30;

function stamp(since: number) {
  return { ms: Math.round(performance.now() - since), at: Date.now() };
}

/**
 * The expert's side of a remote interview: a phone-first card stack.
 * No account, no install. The same engine runs here and picks each next card.
 */
export function InterviewCards() {
  const [state, setState] = useState<'loading' | 'missing' | 'closed' | 'ok' | 'error' | 'done'>('loading');
  const [id, setId] = useState<string | null>(null);
  const [mentor, setMentor] = useState('');
  const [schema, setSchema] = useState<Schema | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const shownAt = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const load = async () => {
      const iid = new URLSearchParams(location.search).get('id');
      if (!iid || !cloudEnabled) return setState('missing');
      try {
        const row = await fetchInterview(iid);
        if (!row) return setState('missing');
        if (!row.open) return setState('closed');
        setId(iid);
        setMentor(row.mentor_name);
        setSchema(row.schema as Schema);
        setAnswers((await fetchInterviewAnswers(iid)) as Answer[]);
        setState('ok');
      } catch (e) {
        setErr((e as Error).message);
        setState('error');
      }
    };
    void load();
  }, []);

  const model = useMemo(() => (schema ? fitModel(schema, answers) : null), [schema, answers]);
  const card = useMemo(() => (schema && model && id ? nextCard(schema, answers, hashString(id), model) : null), [schema, model, answers, id]);
  const cardKey = schema && card ? scenarioKey(schema, card.scenario) : 'none';
  useEffect(() => {
    shownAt.current = performance.now();
  }, [cardKey]);

  async function answer(action: string) {
    if (!card || !id || sending) return;
    const a: Answer = { id: newId(), scenario: card.scenario, action, reason: card.reason, ...stamp(shownAt.current) };
    setSending(true);
    setErr(null);
    try {
      await sendInterviewAnswer(id, a);
      setAnswers((xs) => [...xs, a]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  const mine = answers.length;

  return (
    <div style={{ minHeight: '100dvh', display: 'grid', gridTemplateRows: 'auto 1fr auto', maxWidth: '34rem', margin: '0 auto', padding: '1rem' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, letterSpacing: '-0.02em' }}>
          <LogoMark size={26} /> unwritten
        </span>
        {state === 'ok' && (
          <span className="badge" style={{ minWidth: '2.2rem' }} aria-label={`${mine} cards answered`}>
            {mine}
          </span>
        )}
      </header>

      <main>
        {state === 'loading' && <p className="sub">Opening your cards…</p>}
        {state === 'missing' && <div className="empty">This link doesn’t open any cards. Ask the person who sent it for a new one.</div>}
        {state === 'closed' && <div className="empty">This set of cards has been closed. Thank you for your answers.</div>}
        {state === 'error' && (
          <div className="empty" role="alert">
            Couldn’t open the cards: {err}. Check your connection and reload the page.
          </div>
        )}
        {state === 'done' && (
          <div className="panel" style={{ textAlign: 'center', padding: '2rem 1.25rem' }}>
            <h1 style={{ fontSize: '2rem', fontWeight: 860, letterSpacing: '-0.04em', margin: '0 0 0.5rem' }}>Thank you, {mentor}.</h1>
            <p style={{ color: 'var(--ink-2)' }}>
              Your {mine} answers are with the person who sent you this link. They’ll turn them into a rulebook you can check together.
            </p>
            <button className="btn" onClick={() => setState('ok')}>
              Answer a few more
            </button>
          </div>
        )}
        {state === 'ok' && schema && (
          <>
            {mine === 0 && (
              <p style={{ color: 'var(--ink-2)', marginTop: 0 }}>
                Hi {mentor}. Each card is a situation from your work. Tap what <i>you</i> would do. There are no wrong answers, and you can stop any time.
              </p>
            )}
            {mine >= ENOUGH && (
              <p className="panel" style={{ background: 'var(--p1)', margin: '0 0 1rem', padding: '0.8rem 1rem' }}>
                That’s plenty to learn from. Keep going if you like, or finish now.
              </p>
            )}
            <AnimatePresence mode="wait" initial={false}>
              {card ? (
                <motion.article
                  key={cardKey + mine}
                  className="situation"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -30 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="q">
                    <span>Card {mine + 1}</span>
                    <span>{schema.title}</span>
                  </div>
                  <ul>
                    {cardLines(schema, card.scenario).map((l) => (
                      <li key={l.key}>
                        <i className="dot" aria-hidden />
                        <span>{l.text}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="ask">{schema.question}</p>
                  <div className="actions" style={{ gridTemplateColumns: '1fr' }}>
                    {schema.actions.map((a) => (
                      <button
                        key={a.key}
                        className="action"
                        disabled={sending}
                        style={{ ['--tone' as string]: toneOf(schema, a.key), ['--fill' as string]: fillOf(schema, a.key), gridTemplateColumns: '1fr', padding: '0.95rem 1rem' }}
                        onClick={() => answer(a.key)}
                      >
                        <b>{a.label}</b>
                        <span>{a.hint}</span>
                      </button>
                    ))}
                  </div>
                  {err && (
                    <p role="alert" style={{ color: 'var(--danger)', marginBottom: 0 }}>
                      Not sent: {err}
                    </p>
                  )}
                </motion.article>
              ) : (
                <div className="empty">You’ve answered every card there is. Thank you!</div>
              )}
            </AnimatePresence>
          </>
        )}
      </main>

      <footer style={{ paddingTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <span className="sub">Your answers go only to the person who sent you this link.</span>
        {state === 'ok' && mine > 0 && (
          <button className="btn btn-small" onClick={() => setState('done')}>
            Finish
          </button>
        )}
      </footer>
    </div>
  );
}
