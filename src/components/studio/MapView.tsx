'use client';
import { useMemo, useState } from 'react';
import type { Model } from '@/engine/model';
import { predict } from '@/engine/model';
import { findFlips, judgmentMap } from '@/engine/insight';
import { extractRules, ruleFor, describeRule } from '@/engine/rules';
import { cardLines, shortValue } from '@/engine/describe';
import { templateById } from '@/engine/templates';
import type { Scenario, Value } from '@/engine/types';
import type { Pack } from '@/lib/db';
import { JudgmentMap, MapLegend, defaultAxes } from '../JudgmentMap';
import { ActionChip, pct, toneOf } from '../ui';

export function MapView({ pack, model }: { pack: Pack; model: Model }) {
  const { schema, answers } = pack;
  const [dx, dy] = defaultAxes(schema);
  const [xKey, setX] = useState(dx);
  const [yKey, setY] = useState(dy);
  const [anchor, setAnchor] = useState<Scenario>({ ...schema.baseline });
  const [sel, setSel] = useState<{ x: Value; y: Value } | null>(null);
  const template = pack.templateId ? templateById(pack.templateId) : undefined;

  const rules = useMemo(() => extractRules(schema, model.explainer, answers), [schema, model, answers]);
  const focus: Scenario = useMemo(() => (sel ? { ...anchor, [xKey]: sel.x, [yKey]: sel.y } : anchor), [sel, anchor, xKey, yKey]);
  const p = answers.length ? predict(model, focus) : null;
  const flips = useMemo(() => (answers.length ? findFlips(schema, model, focus, 5).flips : []), [schema, model, focus, answers.length]);
  const rule = ruleFor(rules, focus);

  const truthMatch = useMemo(() => {
    if (!template || !answers.length) return null;
    const m = judgmentMap(schema, model, anchor, xKey, yKey, 24);
    const hit = m.cells.filter((c) => c.action === template.truth({ ...anchor, [xKey]: c.x, [yKey]: c.y })).length;
    return hit / m.cells.length;
  }, [template, schema, model, anchor, xKey, yKey, answers.length]);

  if (answers.length < 2) return <div className="empty">Answer a couple of cards in Teach first. The map is drawn from them.</div>;

  return (
    <div className="map-wrap">
      <section className="panel" aria-label="Judgment map">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem', alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="ax">Across</label>
            <select id="ax" value={xKey} onChange={(e) => { setX(e.target.value); setSel(null); }}>
              {schema.variables.filter((v) => v.key !== yKey).map((v) => (
                <option key={v.key} value={v.key}>{v.label}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ay">Up</label>
            <select id="ay" value={yKey} onChange={(e) => { setY(e.target.value); setSel(null); }}>
              {schema.variables.filter((v) => v.key !== xKey).map((v) => (
                <option key={v.key} value={v.key}>{v.label}</option>
              ))}
            </select>
          </div>
          {truthMatch !== null && (
            <p className="sub" style={{ margin: 0, marginLeft: 'auto' }}>
              Matches simulated {pack.mentorName}’s hidden rules on <b className="mono" style={{ color: 'var(--ink)' }}>{pct(truthMatch)}</b> of this map
            </p>
          )}
        </div>
        <JudgmentMap schema={schema} model={model} anchor={anchor} xKey={xKey} yKey={yKey} selected={sel} onSelect={(x, y) => setSel({ x, y })} />
        <div style={{ marginTop: '1rem' }}>
          <MapLegend schema={schema} />
        </div>

        <h2 style={{ marginTop: '1.5rem' }}>Everything else stays at</h2>
        <div className="controls" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(13rem, 1fr))' }}>
          {schema.variables
            .filter((v) => v.key !== xKey && v.key !== yKey)
            .map((v) => (
              <div className="row" key={v.key}>
                <label htmlFor={`an-${v.key}`}>{v.label}</label>
                {v.kind === 'number' ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      id={`an-${v.key}`}
                      type="range"
                      min={v.min}
                      max={v.max}
                      step={(v.max - v.min) / 100}
                      value={anchor[v.key] as number}
                      onChange={(e) => setAnchor({ ...anchor, [v.key]: Math.round(Number(e.target.value)) })}
                      style={{ flex: 1, padding: 0, accentColor: 'var(--ink)' }}
                    />
                    <span className="mono" style={{ fontSize: '0.8rem', minWidth: '4.5rem', textAlign: 'right' }}>
                      {shortValue(schema, v.key, anchor[v.key])}
                    </span>
                  </div>
                ) : (
                  <div className="seg">
                    {(v.kind === 'boolean' ? [true, false] : v.options.map((o) => o.value)).map((val) => (
                      <button key={String(val)} aria-pressed={anchor[v.key] === val} onClick={() => setAnchor({ ...anchor, [v.key]: val })}>
                        {shortValue(schema, v.key, val)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
        </div>
      </section>

      <aside className="panel" aria-live="polite">
        <h2>{sel ? 'This situation' : 'The first card’s situation'}</h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1rem', display: 'grid', gap: 4 }}>
          {cardLines(schema, focus).map((l) => (
            <li key={l.key} className="casual" style={{ color: l.key === xKey || l.key === yKey ? 'var(--ink)' : 'var(--ink-2)' }}>
              {l.text}
            </li>
          ))}
        </ul>
        {p && (
          <p style={{ margin: '0 0 1rem' }}>
            {pack.mentorName}’s call: <ActionChip schema={schema} action={p.action} />{' '}
            <span className="sub">{pct(p.agreement)} of the committee agrees</span>
          </p>
        )}
        {rule && (
          <p className="sub" style={{ marginTop: 0 }}>
            Rule {rule.id}: {describeRule(schema, rule).when.join(', ') || 'in general'}.
          </p>
        )}
        <h2 style={{ marginTop: '1.25rem' }}>What would change the call</h2>
        {flips.length ? (
          <div style={{ display: 'grid', gap: '0.6rem' }}>
            {flips.map((f, i) => (
              <div key={i} className="flip" style={{ ['--tone' as string]: toneOf(schema, f.action) }}>
                If {f.changes.map((c) => `${schema.variables.find((v) => v.key === c.field)?.label.toLowerCase()} were ${shortValue(schema, c.field, c.to)}`).join(' and ')}
                , the call becomes <b>{schema.actions.find((a) => a.key === f.action)?.label}</b>.
              </div>
            ))}
          </div>
        ) : (
          <p className="sub">No single change flips this call. It is a settled one.</p>
        )}
        <p className="sub" style={{ marginTop: '1.25rem' }}>Click any square on the map to ask about that situation.</p>
      </aside>
    </div>
  );
}
