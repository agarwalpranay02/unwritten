'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HelpCircle, Undo2, Play, Square } from 'lucide-react';
import type { Model } from '@/engine/model';
import { fitModel, predict } from '@/engine/model';
import { nextCard } from '@/engine/query';
import { cardLines, reasonText } from '@/engine/describe';
import { findContradictions, meanAgreement, type Contradiction } from '@/engine/insight';
import { extractRules } from '@/engine/rules';
import { randomScenario, scenarioKey } from '@/engine/scenario';
import { hashString, mulberry32 } from '@/engine/rng';
import { templateById } from '@/engine/templates';
import type { Answer, Scenario } from '@/engine/types';
import type { Pack } from '@/lib/db';
import { newId } from '@/lib/db';
import { addAnswer, removeAnswer, resetAnswers } from '@/lib/packs';
import { JudgmentMap, MapLegend, defaultAxes } from '../JudgmentMap';
import { RemoteInterview } from './RemoteInterview';
import { ActionChip, Dialog, actionLabel, fillOf, pct, toneOf } from '../ui';

export function Teach({ pack, model, toast }: { pack: Pack; model: Model; toast: (m: string) => void }) {
  const { schema, answers } = pack;
  const seed = hashString(pack.id);
  const card = useMemo(() => nextCard(schema, answers, seed, model), [schema, answers, seed, model]);
  const shownAt = useRef(0);
  const reduce = useReducedMotion();
  const [whyFor, setWhyFor] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Contradiction | null>(null);
  const [settled, setSettled] = useState<Set<string>>(new Set());
  const [auto, setAuto] = useState(false);
  const stopAuto = useRef(false);
  const template = pack.templateId ? templateById(pack.templateId) : undefined;

  const cardId = card ? scenarioKey(schema, card.scenario) : 'done';
  const why = whyFor === cardId;
  const setWhy = (open: boolean | ((w: boolean) => boolean)) => {
    const next = typeof open === 'function' ? open(why) : open;
    setWhyFor(next ? cardId : null);
  };
  useEffect(() => {
    shownAt.current = performance.now();
  }, [cardId]);

  const guess = card && answers.length >= 3 ? predict(model, card.scenario) : null;

  async function answer(action: string, opts: { simulated?: boolean; quiet?: boolean } = {}) {
    if (!card) return;
    const a: Answer = {
      id: newId(),
      scenario: card.scenario,
      action,
      ms: Math.round(performance.now() - shownAt.current),
      reason: card.reason,
      at: Date.now(),
      guess: guess?.action,
      simulated: opts.simulated || undefined,
    };
    await addAnswer(pack.id, a);
    if (opts.quiet) return;
    const found = findContradictions(schema, [...answers, a]).find((c) => c.b.id === a.id || c.a.id === a.id);
    if (found) {
      setConflict(found);
      return;
    }
    if (guess) toast(guess.action === action ? 'Unwritten saw that coming.' : `Unwritten guessed “${actionLabel(schema, guess.action)}”. Learning from it.`);
  }

  useEffect(() => {
    if (auto || conflict) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < schema.actions.length) {
        e.preventDefault();
        void answer(schema.actions[i].key);
      }
      if (e.key === '?') setWhy((w) => !w);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /** Starter packs only: a simulated mentor answers, so visitors can watch the engine learn. */
  async function runSimulated(n: number) {
    if (!template) return;
    setAuto(true);
    stopAuto.current = false;
    let local = [...answers];
    for (let i = 0; i < n && !stopAuto.current; i++) {
      const m = fitModel(schema, local);
      const c = nextCard(schema, local, seed, m);
      if (!c) break;
      const g = local.length >= 3 ? predict(m, c.scenario).action : undefined;
      const a: Answer = {
        id: newId(),
        scenario: c.scenario,
        action: template.truth(c.scenario),
        ms: 900,
        reason: c.reason,
        at: Date.now(),
        guess: g,
        simulated: true,
      };
      local = [...local, a];
      await addAnswer(pack.id, a);
      await new Promise((r) => setTimeout(r, reduce ? 30 : 260));
    }
    setAuto(false);
  }

  const contradictions = useMemo(
    () => findContradictions(schema, answers).filter((c) => !settled.has(c.a.id + c.b.id)),
    [schema, answers, settled],
  );
  const rules = useMemo(() => extractRules(schema, model.explainer, answers), [schema, model, answers]);
  const confidence = useMemo(() => {
    const rand = mulberry32(seed ^ 99);
    const probe: Scenario[] = Array.from({ length: 160 }, () => randomScenario(schema, rand));
    return answers.length ? meanAgreement(model, probe) : 0;
  }, [schema, model, answers.length, seed]);
  const recentGuesses = answers.filter((a) => a.guess).slice(-10);
  const calledIt = recentGuesses.length ? recentGuesses.filter((a) => a.guess === a.action).length / recentGuesses.length : null;
  const [xKey, yKey] = defaultAxes(schema);

  const highlight = card?.reason.kind === 'one-change' || card?.reason.kind === 'boundary' ? card.reason.field : null;

  return (
    <div className="teach">
      {pack.demo && answers.length > 0 && (
        <div className="panel no-print" style={{ gridColumn: '1 / -1', background: 'var(--p2)', display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', padding: '0.9rem 1.1rem' }}>
          <span>
            <b>Simulated {pack.mentorName} has already answered {answers.length} cards</b>, so every view has something to show. Keep going, or answer them
            yourself from the start.
          </span>
          <button className="btn btn-small" onClick={() => resetAnswers(pack.id)}>
            Start fresh
          </button>
        </div>
      )}
      <section aria-label="Current card">
        <div className="card-stage hatch">
          <AnimatePresence mode="wait" initial={false}>
            {card ? (
              <motion.article
                key={cardId + answers.length}
                className="situation"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, rotate: -0.6 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40, rotate: -2 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <div className="q">
                  <span>
                    Card {answers.length + 1} for {pack.mentorName}
                  </span>
                  <span>{schema.role}</span>
                </div>
                <ul>
                  {cardLines(schema, card.scenario).map((l) => (
                    <li key={l.key} className={l.key === highlight ? 'changed' : undefined}>
                      <i className="dot" aria-hidden />
                      <span>{l.text}</span>
                    </li>
                  ))}
                </ul>
                <p className="ask">{schema.question}</p>
                <div className="actions" role="group" aria-label="Answer" style={{ gridTemplateColumns: `repeat(${schema.actions.length <= 4 ? 2 : 3}, minmax(0, 1fr))` }}>
                  {schema.actions.map((a, i) => (
                    <button
                      key={a.key}
                      className="action"
                      style={{ ['--tone' as string]: toneOf(schema, a.key), ['--fill' as string]: fillOf(schema, a.key) }}
                      onClick={() => answer(a.key)}
                      disabled={auto}
                    >
                      <kbd>{i + 1}</kbd>
                      <b>{a.label}</b>
                      <span>{a.hint}</span>
                    </button>
                  ))}
                </div>
                <div className="why">
                  <HelpCircle size={16} aria-hidden />
                  {why ? (
                    <span>{reasonText(schema, card.reason)}</span>
                  ) : (
                    <button className="btn-quiet btn btn-small" style={{ padding: 0 }} onClick={() => setWhy(true)}>
                      Why this card?
                    </button>
                  )}
                </div>
              </motion.article>
            ) : (
              <div className="empty">Every distinct card has been asked. The rulebook is as complete as this pack allows.</div>
            )}
          </AnimatePresence>
        </div>

        <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1rem', alignItems: 'center' }}>
          {answers.length > 0 && (
            <button className="btn btn-quiet btn-small" disabled={auto} onClick={() => removeAnswer(pack.id, answers[answers.length - 1].id)}>
              <Undo2 size={15} aria-hidden /> Undo last answer
            </button>
          )}
          {template &&
            (auto ? (
              <button className="btn btn-small" onClick={() => (stopAuto.current = true)}>
                <Square size={14} aria-hidden /> Stop
              </button>
            ) : (
              <button className="btn btn-small" onClick={() => runSimulated(10)}>
                <Play size={14} aria-hidden /> Let simulated {pack.mentorName} answer 10
              </button>
            ))}
          {template && (
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-3)' }}>
              {template.blurb} This {pack.mentorName} is simulated: every answer comes from hidden written rules, so you can check what Unwritten finds.
            </span>
          )}
        </div>
      </section>

      <aside style={{ display: 'grid', gap: '1rem' }} aria-label="What Unwritten has learned">
        <div className="panel">
          <div className="stats">
            <div className="stat">
              <b>{answers.length}</b>
              <span>cards answered</span>
            </div>
            <div className="stat">
              <b>{calledIt === null ? '–' : pct(calledIt)}</b>
              <span>right guesses, last {recentGuesses.length || 10}</span>
            </div>
            <div className="stat">
              <b>{answers.length ? rules.length : '–'}</b>
              <span>rules found</span>
            </div>
          </div>
          <div style={{ marginTop: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--ink-3)', marginBottom: 6 }}>
              <span>How sure the engine is</span>
              <span className="mono">{pct(confidence)}</span>
            </div>
            <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(confidence * 100)} aria-label="Engine confidence">
              <i style={{ width: pct(confidence) }} />
            </div>
          </div>
        </div>

        <div className="panel">
          <h2>The judgment map so far</h2>
          {answers.length >= 2 ? (
            <>
              <JudgmentMap schema={schema} model={model} anchor={schema.baseline} xKey={xKey} yKey={yKey} steps={16} compact />
              <p className="sub" style={{ margin: '0.6rem 0 0.5rem' }}>
                {schema.variables.find((v) => v.key === xKey)?.label} across, {schema.variables.find((v) => v.key === yKey)?.label} up. Everything else
                as on the first card.
              </p>
              <MapLegend schema={schema} />
            </>
          ) : (
            <p className="sub">Answer two cards and the map starts drawing itself.</p>
          )}
        </div>

        <RemoteInterview pack={pack} toast={toast} active />

        {contradictions.length > 0 && (
          <div className="panel" style={{ background: 'var(--p2)', borderColor: 'var(--line-strong)' }}>
            <h2>{contradictions.length === 1 ? 'One pair of answers disagrees' : `${contradictions.length} pairs of answers disagree`}</h2>
            <p className="sub" style={{ marginTop: 0 }}>Nearly the same situation, different calls. Settling them sharpens the rulebook.</p>
            <button className="btn btn-small" onClick={() => setConflict(contradictions[0])}>
              Review
            </button>
          </div>
        )}

        {answers.length > 0 && (
          <div className="panel">
            <h2>Recent answers</h2>
            <ul className="history">
              {[...answers]
                .slice(-8)
                .reverse()
                .map((a) => (
                  <li key={a.id}>
                    <ActionChip schema={schema} action={a.action} />
                    <span className="t">{cardLines(schema, a.scenario).map((l) => l.text).slice(0, 2).join(', ')}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </aside>

      {conflict && (
        <ConflictDialog
          pack={pack}
          c={conflict}
          onClose={() => setConflict(null)}
          onSettle={(keep) => {
            const key = conflict.a.id + conflict.b.id;
            if (keep === 'a') void removeAnswer(pack.id, conflict.b.id);
            if (keep === 'b') void removeAnswer(pack.id, conflict.a.id);
            setSettled((s) => new Set(s).add(key));
            setConflict(null);
            toast(keep === 'both' ? 'Kept both. A detail that isn’t on the card is making the difference.' : 'Settled.');
          }}
        />
      )}
    </div>
  );
}

function ConflictDialog({ pack, c, onClose, onSettle }: { pack: Pack; c: Contradiction; onClose: () => void; onSettle: (keep: 'a' | 'b' | 'both') => void }) {
  const { schema } = pack;
  return (
    <Dialog title={c.differences.length ? 'These two look almost the same' : 'Same card, two answers'} onClose={onClose}>
      <p style={{ color: 'var(--ink-2)', marginTop: 0 }}>
        {c.differences.length
          ? 'Only the highlighted detail changed a little, but the call changed. Which one is right?'
          : 'You were shown this exact situation twice and answered differently. Which one is right?'}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <ConflictSide schema={schema} differences={c.differences} a={c.a} label="Earlier" />
        <ConflictSide schema={schema} differences={c.differences} a={c.b} label="Later" />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1rem' }}>
        <button className="btn" onClick={() => onSettle('a')}>
          Keep the earlier answer
        </button>
        <button className="btn" onClick={() => onSettle('b')}>
          Keep the later answer
        </button>
        <button className="btn btn-quiet" onClick={() => onSettle('both')}>
          Both are right
        </button>
      </div>
    </Dialog>
  );
}

function ConflictSide({ schema, differences, a, label }: { schema: Pack['schema']; differences: string[]; a: Answer; label: string }) {
  return (
    <div className="panel" style={{ padding: '1rem' }}>
      <p className="sub" style={{ margin: '0 0 0.5rem' }}>{label}</p>
      <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 0.75rem', display: 'grid', gap: 4 }}>
        {cardLines(schema, a.scenario).map((l) => (
          <li key={l.key} className="casual">
            <span className={differences.includes(l.key) ? 'hl' : undefined}>{l.text}</span>
          </li>
        ))}
      </ul>
      <ActionChip schema={schema} action={a.action} />
    </div>
  );
}
