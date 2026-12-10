'use client';
import { useMemo, useState } from 'react';
import type { Model } from '@/engine/model';
import { fitModel, predict } from '@/engine/model';
import { testSet } from '@/engine/benchmark';
import { cohenKappa, kappaLabel } from '@/engine/stats';
import { judgmentMap } from '@/engine/insight';
import { cardLines, shortValue } from '@/engine/describe';
import type { Scenario, Schema } from '@/engine/types';
import type { Pack } from '@/lib/db';
import { createFromTemplate } from '@/lib/packs';
import { ALL_TEMPLATES } from '@/engine/templates';
import { defaultAxes } from '../JudgmentMap';
import { ActionChip, pct, toneHex } from '../ui';

const MIN = 8;

/** Two packs can be compared when they describe the same details and the same actions. */
export function compatible(a: Schema, b: Schema): boolean {
  const keys = (s: Schema) => s.variables.map((v) => `${v.kind}:${v.key}`).join('|') + '#' + s.actions.map((x) => x.key).join('|');
  return keys(a) === keys(b);
}

export function Compare({ pack, model, packs, onOpen }: { pack: Pack; model: Model; packs: Pack[]; onOpen: (id: string) => void }) {
  const others = useMemo(() => packs.filter((p) => p.id !== pack.id && compatible(p.schema, pack.schema)), [packs, pack]);
  const [otherId, setOtherId] = useState<string | null>(null);
  const other = useMemo(() => others.find((p) => p.id === otherId) ?? others[0], [others, otherId]);
  const otherModel = useMemo(() => (other ? fitModel(other.schema, other.answers) : null), [other]);
  const { schema } = pack;
  const sibling = ALL_TEMPLATES.find((t) => t.schema.id === schema.id && t.id !== pack.templateId && pack.templateId);

  const result = useMemo(() => {
    if (!other || !otherModel || pack.answers.length < MIN || other.answers.length < MIN) return null;
    const test = testSet(schema, 11, 1500);
    const a: string[] = [];
    const b: string[] = [];
    const split: { s: Scenario; a: string; b: string; sure: number }[] = [];
    for (const s of test) {
      const pa = predict(model, s);
      const pb = predict(otherModel, s);
      a.push(pa.action);
      b.push(pb.action);
      if (pa.action !== pb.action) split.push({ s, a: pa.action, b: pb.action, sure: Math.min(pa.agreement, pb.agreement) });
    }
    split.sort((x, y) => y.sure - x.sure);
    const agree = 1 - split.length / test.length;
    // How much each detail is involved: share of disagreements that vanish when that detail is moved to the baseline value.
    const [xKey, yKey] = defaultAxes(schema);
    const mapA = judgmentMap(schema, model, schema.baseline, xKey, yKey, 18);
    const mapB = judgmentMap(schema, otherModel, schema.baseline, xKey, yKey, 18);
    return { agree, kappa: cohenKappa(a, b), split: split.slice(0, 5), total: test.length, mapA, mapB, xKey, yKey, n: split.length };
  }, [other, otherModel, model, pack.answers.length, schema]);

  if (!others.length) {
    return (
      <div className="empty" style={{ display: 'grid', gap: '1rem', justifyItems: 'center' }}>
        <p style={{ margin: 0, maxWidth: '36rem' }}>
          Teach the same decision to a second person, and Unwritten shows exactly where the two of them disagree. Most teams find disagreements nobody
          knew about.
        </p>
        {sibling ? (
          <button className="btn btn-primary" onClick={async () => onOpen((await createFromTemplate(sibling.id)).id)}>
            Start a pack for simulated {sibling.mentorName}
          </button>
        ) : (
          <p className="sub" style={{ margin: 0 }}>In Packs, start another pack with the same details and actions, for another expert.</p>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'end', flexWrap: 'wrap' }}>
        <div className="field">
          <label htmlFor="cmp">Compare {pack.mentorName} with</label>
          <select id="cmp" value={other?.id} onChange={(e) => setOtherId(e.target.value)}>
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {p.mentorName} ({p.answers.length} cards)
              </option>
            ))}
          </select>
        </div>
      </div>

      {!result || !other ? (
        <div className="empty">
          Both need at least {MIN} answered cards. {pack.mentorName} has {pack.answers.length}, {other?.mentorName} has {other?.answers.length}.
        </div>
      ) : (
        <>
          <div className="report-grid">
            <div className="panel">
              <div className="big-number">{pct(result.agree)}</div>
              <p className="sub">
                of all {result.total} situations, {pack.mentorName} and {other.mentorName} would make the same call.
              </p>
            </div>
            <div className="panel">
              <div className="big-number">{result.kappa.toFixed(2)}</div>
              <p className="sub">Cohen’s kappa between them: {kappaLabel(result.kappa).toLowerCase()} agreement beyond chance.</p>
            </div>
            <div className="panel">
              <div className="big-number">{result.n}</div>
              <p className="sub">situations where they would decide differently. The clearest five are below.</p>
            </div>
          </div>

          <section className="panel">
            <h2>Where they split</h2>
            <p className="sub" style={{ marginTop: 0 }}>
              {schema.variables.find((v) => v.key === result.xKey)?.label} across, {schema.variables.find((v) => v.key === result.yKey)?.label} up, everything
              else as on the first card. Split squares are where they disagree: {pack.mentorName}’s call on the upper left, {other.mentorName}’s on the lower right.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${result.mapA.xs.length}, 1fr)`, gap: 2, maxWidth: '34rem' }} role="img" aria-label="Map of where the two experts agree and disagree">
              {[...result.mapA.ys].reverse().flatMap((y) =>
                result.mapA.xs.map((x) => {
                  const a = result.mapA.cells.find((c) => c.x === x && c.y === y)!.action;
                  const b = result.mapB.cells.find((c) => c.x === x && c.y === y)!.action;
                  const ca = toneHex(schema, a);
                  const cb = toneHex(schema, b);
                  return (
                    <i
                      key={`${x}|${y}`}
                      title={`${shortValue(schema, result.xKey, x)}, ${shortValue(schema, result.yKey, y)}`}
                      style={{
                        aspectRatio: '1',
                        borderRadius: 3,
                        background: a === b ? ca + '66' : `linear-gradient(135deg, ${ca} 50%, ${cb} 50%)`,
                        outline: a === b ? undefined : '1.5px solid var(--ink)',
                        outlineOffset: -1,
                      }}
                    />
                  );
                }),
              )}
            </div>
          </section>

          <section className="panel">
            <h2>The clearest disagreements</h2>
            <div style={{ display: 'grid', gap: '0.9rem' }}>
              {result.split.map((d, i) => (
                <div key={i} style={{ display: 'grid', gap: 6, paddingBottom: '0.9rem', borderBottom: i < result.split.length - 1 ? '1px dashed var(--line-strong)' : undefined }}>
                  <div className="casual">{cardLines(schema, d.s).map((l) => l.text).join(', ')}</div>
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span>
                      {pack.mentorName}: <ActionChip schema={schema} action={d.a} />
                    </span>
                    <span>
                      {other.mentorName}: <ActionChip schema={schema} action={d.b} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
