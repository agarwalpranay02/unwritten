'use client';
import { useMemo, useState } from 'react';
import type { Model } from '@/engine/model';
import { buildQuiz, scoreSuccessor, type SuccessorReport } from '@/engine/successor';
import { extractRules, describeRule } from '@/engine/rules';
import { cardLines } from '@/engine/describe';
import { kappaLabel } from '@/engine/stats';
import { hashString } from '@/engine/rng';
import type { Pack } from '@/lib/db';
import { recordQuiz } from '@/lib/packs';
import { ActionChip, fillOf, pct, toneOf } from '../ui';

export const MIN_ANSWERS_FOR_QUIZ = 8;

export function Successor({ pack, model }: { pack: Pack; model: Model }) {
  const { schema, answers } = pack;
  const [name, setName] = useState('');
  const [round, setRound] = useState(0);
  const [given, setGiven] = useState<string[] | null>(null);
  const quiz = useMemo(
    () => (answers.length >= MIN_ANSWERS_FOR_QUIZ ? buildQuiz(schema, answers, 12, hashString(pack.templateId ?? pack.id) + round) : []),
    [schema, answers, pack.templateId, pack.id, round],
  );
  const rules = useMemo(() => extractRules(schema, model.explainer, answers), [schema, model, answers]);
  const [report, setReport] = useState<SuccessorReport | null>(null);

  if (answers.length < MIN_ANSWERS_FOR_QUIZ) {
    return (
      <div className="empty">
        The test is built from what {pack.mentorName} taught. Answer at least {MIN_ANSWERS_FOR_QUIZ} cards first ({answers.length} so far).
      </div>
    );
  }

  if (report) return <Report pack={pack} report={report} rules={rules} name={name} onAgain={() => { setReport(null); setGiven(null); setRound((r) => r + 1); }} />;

  if (!given) {
    return (
      <section className="panel" style={{ maxWidth: '40rem' }}>
        <h2>Hand this to whoever takes over</h2>
        <p style={{ color: 'var(--ink-2)', marginTop: 0 }}>
          {quiz.length} cards. For each, they pick what {pack.mentorName} would do. Most are everyday situations; the rest sit right on the edge
          where one detail changes the call. Afterwards they get a score and coaching on the rules they missed.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setGiven([]);
          }}
          style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'end' }}
        >
          <div className="field" style={{ flex: '1 1 14rem' }}>
            <label htmlFor="succ-name">Their name</label>
            <input id="succ-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ravi" />
          </div>
          <button className="btn btn-primary">Start the test</button>
        </form>
        {pack.quizzes && pack.quizzes.length > 0 && (
          <>
            <h2 style={{ marginTop: '1.5rem' }}>Earlier tests</h2>
            <ul className="history">
              {[...pack.quizzes].reverse().map((q) => (
                <li key={q.at}>
                  <span className="mono" style={{ minWidth: '3.5rem' }}>{pct(q.agreement)}</span>
                  <span>{q.name || 'Someone'}</span>
                  <span className="sub">{new Date(q.at).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    );
  }

  const i = given.length;
  const q = quiz[i];
  return (
    <section style={{ maxWidth: '46rem' }} aria-label="Successor test">
      <div className="meter" style={{ marginBottom: '1rem' }} aria-hidden>
        <i style={{ width: pct(i / quiz.length) }} />
      </div>
      <article className="situation">
        <div className="q">
          <span>
            Card {i + 1} of {quiz.length}
          </span>
          <span>What would {pack.mentorName} do?</span>
        </div>
        <ul>
          {cardLines(schema, q.scenario).map((l) => (
            <li key={l.key}>
              <i className="dot" aria-hidden />
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
        <div className="actions" style={{ gridTemplateColumns: `repeat(${schema.actions.length <= 4 ? 2 : 3}, minmax(0, 1fr))` }}>
          {schema.actions.map((a, k) => (
            <button
              key={a.key}
              className="action"
              style={{ ['--tone' as string]: toneOf(schema, a.key), ['--fill' as string]: fillOf(schema, a.key) }}
              onClick={async () => {
                const next = [...given, a.key];
                if (next.length === quiz.length) {
                  const r = scoreSuccessor(schema, quiz, next);
                  await recordQuiz(pack.id, { name, agreement: r.agreement.p, kappa: r.kappa });
                  setReport(r);
                }
                setGiven(next);
              }}
            >
              <kbd>{k + 1}</kbd>
              <b>{a.label}</b>
              <span>{a.hint}</span>
            </button>
          ))}
        </div>
      </article>
    </section>
  );
}

function Report({ pack, report, rules, name, onAgain }: { pack: Pack; report: SuccessorReport; rules: ReturnType<typeof extractRules>; name: string; onAgain: () => void }) {
  const { schema } = pack;
  const who = name || 'They';
  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="report-grid">
        <div className="panel">
          <div className="big-number">{pct(report.agreement.p)}</div>
          <p className="sub">
            matched {pack.mentorName} on {report.agree} of {report.n} cards. 95% interval {pct(report.agreement.low)} to {pct(report.agreement.high)}.
          </p>
        </div>
        <div className="panel">
          <div className="big-number">{report.kappa.toFixed(2)}</div>
          <p className="sub">Cohen’s kappa, agreement beyond chance: {kappaLabel(report.kappa).toLowerCase()}.</p>
        </div>
        <div className="panel">
          <div className="big-number">
            {pct(report.coreAgreement)} <span style={{ fontSize: '0.5em', color: 'var(--ink-3)' }}>/ {pct(report.edgeAgreement)}</span>
          </div>
          <p className="sub">Everyday cards / edge cards, where one detail flips the call.</p>
        </div>
      </div>

      <section className="panel">
        <h2>{report.coaching.length ? `What ${who === 'They' ? 'they' : who} should go over with ${pack.mentorName}` : `${who} think${who === 'They' ? '' : 's'} like ${pack.mentorName} on every rule tested.`}</h2>
        <div style={{ display: 'grid', gap: '1rem' }}>
          {report.coaching.map((c) => {
            const rule = rules.find((r) => r.id === c.ruleId);
            const d = rule ? describeRule(schema, rule) : null;
            return (
              <div key={c.ruleId} className="flip" style={{ ['--tone' as string]: rule ? toneOf(schema, rule.action) : undefined }}>
                <div>
                  <span className="mono sub">{c.ruleId}</span> {d ? `When ${d.when.join(', and ') || 'nothing else applies'}, ${pack.mentorName}’s call is “${d.then}”.` : ''}
                </div>
                {c.misses.map((m, i) => (
                  <div key={i} className="sub" style={{ marginTop: 4, fontVariationSettings: 'var(--linear)' }}>
                    Chose <ActionChip schema={schema} action={m.given} /> instead of <ActionChip schema={schema} action={m.expected} /> for “
                    {cardLines(schema, m.scenario).map((l) => l.text).join(', ')}”
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>
      <div>
        <button className="btn" onClick={onAgain}>
          Take a fresh test
        </button>
      </div>
    </div>
  );
}
