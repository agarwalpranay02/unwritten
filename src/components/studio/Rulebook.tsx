'use client';
import { useMemo } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import type { Model } from '@/engine/model';
import { extractRules, describeRule, conditionMatches, ruleSignature, type Rule } from '@/engine/rules';
import { randomScenario } from '@/engine/scenario';
import { mulberry32, hashString } from '@/engine/rng';
import { templateById } from '@/engine/templates';
import type { Answer, Schema } from '@/engine/types';
import type { Pack } from '@/lib/db';
import { exportPack } from '@/lib/packs';
import { fillOf, pct, toneOf } from '../ui';
import { CloudShare } from './CloudShare';
import { RuleReview } from './RuleReview';
import { db } from '@/lib/db';
import { useState } from 'react';

export function rulebookMarkdown(pack: Pack, rules: Rule[]): string {
  const { schema } = pack;
  const lines = [
    `# ${pack.mentorName}’s rulebook: ${schema.title}`,
    '',
    `${schema.question} Learned by Unwritten from ${pack.answers.length} answered cards.`,
    '',
  ];
  for (const r of rules) {
    const d = describeRule(schema, r);
    lines.push(`## ${r.id}. ${d.then}`, '', d.when.length ? `When ${d.when.join(', and ')}.` : 'In every other case.', '', `Backed by ${r.support.length} answers, ${r.exceptions.length} exceptions.`, '');
  }
  lines.push('## What the actions mean', '');
  for (const a of schema.actions) lines.push(`- **${a.label}**: ${a.hint}`);
  return lines.join('\n');
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function RuleCards({
  schema,
  rules,
  answers,
  truth,
  mentor,
  confirmed,
  onConfirm,
  onChallenge,
}: {
  schema: Schema;
  rules: Rule[];
  answers: Answer[];
  truth?: (s: Record<string, unknown>) => string;
  mentor?: string;
  confirmed?: Set<string>;
  onConfirm?: (r: Rule) => void;
  onChallenge?: (r: Rule) => void;
}) {
  const truthAgreement = useMemo(() => {
    if (!truth) return new Map<string, number>();
    const rand = mulberry32(hashString(schema.id));
    const sample = Array.from({ length: 3000 }, () => randomScenario(schema, rand));
    const out = new Map<string, number>();
    for (const r of rules) {
      const inside = sample.filter((s) => r.conditions.every((c) => conditionMatches(c, s)));
      if (inside.length) out.set(r.id, inside.filter((s) => truth(s) === r.action).length / inside.length);
    }
    return out;
  }, [schema, rules, truth]);

  const slowest = useMemo(() => {
    const human = answers.filter((a) => !a.simulated && a.ms > 0);
    const byRule = new Map<string, number[]>();
    for (const a of human) {
      const r = rules.find((x) => x.conditions.every((c) => conditionMatches(c, a.scenario)));
      if (r) byRule.set(r.id, [...(byRule.get(r.id) ?? []), a.ms]);
    }
    let best: { id: string; ms: number } | null = null;
    for (const [id, ms] of byRule) {
      if (ms.length < 2) continue;
      const avg = ms.reduce((x, y) => x + y, 0) / ms.length;
      if (!best || avg > best.ms) best = { id, ms: avg };
    }
    return best?.id;
  }, [answers, rules]);

  return (
    <div className="rulebook">
      {rules.map((r) => {
        const d = describeRule(schema, r);
        const t = truthAgreement.get(r.id);
        return (
          <article key={r.id} className="rule-card">
            <span className="badge id" style={{ ['--tint' as string]: fillOf(schema, r.action) }}>
              {r.id}
            </span>
            <div className="rule">
              <span className="when">{d.when.length ? 'When ' : 'Otherwise, '}</span>
              {d.when.map((w, i) => (
                <span key={i}>
                  <span className="cond">{w}</span>
                  {i < d.when.length - 2 ? ', ' : i === d.when.length - 2 ? ' and ' : ''}
                </span>
              ))}
              <br />
              <span className="then">
                <i className="swatch" style={{ background: toneOf(schema, r.action), marginRight: 8 }} aria-hidden />
                {d.then}.
              </span>
            </div>
            {slowest === r.id && (
              <p className="sub" style={{ margin: 0 }}>
                <span className="hl">Slowest to decide.</span> Worth a conversation.
              </p>
            )}
            {onConfirm && onChallenge && (
              <div className="no-print" style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {confirmed?.has(ruleSignature(r)) ? (
                  <span className="chip" style={{ background: 'var(--p1)' }}>
                    ✓ Confirmed by {mentor}
                  </span>
                ) : (
                  <button className="btn btn-small" onClick={() => onConfirm(r)}>
                    ✓ {mentor} agrees
                  </button>
                )}
                <button className="btn btn-small btn-quiet" onClick={() => onChallenge(r)}>
                  Not quite right
                </button>
              </div>
            )}
            <div className="meta">
              <span>{r.support.length} {r.support.length === 1 ? 'answer' : 'answers'}</span>
              <span>{r.exceptions.length ? `${r.exceptions.length} ${r.exceptions.length === 1 ? 'exception' : 'exceptions'}` : 'no exceptions'}</span>
              {t !== undefined && <span title="Share of this rule’s situations where the simulated mentor’s hidden rules agree">{pct(t)} true to hidden rules</span>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function Rulebook({ pack, model, toast }: { pack: Pack; model: Model; toast: (m: string) => void }) {
  const { schema, answers } = pack;
  const rules = useMemo(() => extractRules(schema, model.explainer, answers), [schema, model, answers]);
  const template = pack.templateId ? templateById(pack.templateId) : undefined;
  const [challenge, setChallenge] = useState<Rule | null>(null);
  const confirmed = useMemo(() => new Set(pack.confirmed ?? []), [pack.confirmed]);
  const confirmedNow = rules.filter((r) => confirmed.has(ruleSignature(r))).length;
  if (answers.length < 3) return <div className="empty">The rulebook writes itself once {pack.mentorName} has answered a few cards.</div>;
  const base = slug(`${pack.mentorName}-${schema.title}`);

  return (
    <div style={{ display: 'grid', gap: '1.5rem' }}>
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        <button className="btn btn-small" onClick={() => download(`${base}-rulebook.md`, rulebookMarkdown(pack, rules), 'text/markdown')}>
          <FileText size={15} aria-hidden /> Download as Markdown
        </button>
        <button className="btn btn-small" onClick={() => window.print()}>
          <Printer size={15} aria-hidden /> Print
        </button>
        <button className="btn btn-small" onClick={() => download(`${base}.unwritten.json`, exportPack(pack), 'application/json')}>
          <Download size={15} aria-hidden /> Download the pack
        </button>
        <CloudShare pack={pack} />
      </div>
      <p className="sub" style={{ margin: 0 }}>
        Go through the rules with {pack.mentorName}. {confirmedNow} of {rules.length} confirmed so far. When one isn’t right, answering a few situations it covers
        corrects it.
      </p>
      <RuleCards
        schema={schema}
        rules={rules}
        answers={answers}
        truth={template?.truth as never}
        mentor={pack.mentorName}
        confirmed={confirmed}
        onConfirm={(r) => db.packs.update(pack.id, { confirmed: [...new Set([...(pack.confirmed ?? []), ruleSignature(r)])] })}
        onChallenge={setChallenge}
      />
      {challenge && <RuleReview pack={pack} rule={challenge} onClose={() => setChallenge(null)} toast={toast} />}
      <section className="panel">
        <h2>What the actions mean</h2>
        <dl style={{ margin: 0, display: 'grid', gap: '0.5rem' }}>
          {schema.actions.map((a) => (
            <div key={a.key}>
              <dt style={{ display: 'inline', fontWeight: 640 }}>
                <i className="swatch" style={{ background: toneOf(schema, a.key), marginRight: 8 }} aria-hidden />
                {a.label}.{' '}
              </dt>
              <dd style={{ display: 'inline', margin: 0, color: 'var(--ink-2)' }}>{a.hint}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
