'use client';
import { useMemo } from 'react';
import type { Model } from '@/engine/model';
import { judgmentMap } from '@/engine/insight';
import { shortValue } from '@/engine/describe';
import type { Scenario, Schema, Value } from '@/engine/types';
import { actionLabel, toneHex } from './ui';

type Props = {
  schema: Schema;
  model: Model;
  anchor: Scenario;
  xKey: string;
  yKey: string;
  steps?: number;
  selected?: { x: Value; y: Value } | null;
  onSelect?: (x: Value, y: Value) => void;
  compact?: boolean;
};

/**
 * What the mentor would do across two details of the situation, all else held fixed.
 * Colour is the action; faded colour means the engine is unsure there.
 */
export function JudgmentMap({ schema, model, anchor, xKey, yKey, steps = 24, selected, onSelect, compact }: Props) {
  const map = useMemo(() => judgmentMap(schema, model, anchor, xKey, yKey, steps), [schema, model, anchor, xKey, yKey, steps]);
  const xVar = schema.variables.find((v) => v.key === xKey)!;
  const yVar = schema.variables.find((v) => v.key === yKey)!;
  const rows = [...map.ys].reverse();
  const cols = map.xs.length;
  const cellAt = (x: Value, y: Value) => map.cells.find((c) => c.x === x && c.y === y)!;

  const tick = (key: string, value: Value) => shortValue(schema, key, typeof value === 'number' ? Math.round(value) : value);

  return (
    <figure style={{ margin: 0 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '0.5rem' }}>
        <div
          className="axis"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', textAlign: 'right', minWidth: compact ? 0 : '4.5rem' }}
          aria-hidden
        >
          {yVar.kind === 'number' ? (
            <>
              <span>{tick(yKey, map.ys[map.ys.length - 1])}</span>
              {!compact && <span style={{ color: 'var(--ink-2)' }}>{yVar.label}</span>}
              <span>{tick(yKey, map.ys[0])}</span>
            </>
          ) : (
            rows.map((y) => (
              <span key={String(y)} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                {compact ? '' : tick(yKey, y)}
              </span>
            ))
          )}
        </div>
        <div
          className="map-grid"
          role="grid"
          aria-label={`What ${schema.role.toLowerCase()} would do by ${xVar.label} and ${yVar.label}`}
          style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: compact ? 1 : 2 }}
        >
          {rows.map((y) =>
            map.xs.map((x) => {
              const c = cellAt(x, y);
              const isSel = !!selected && selected.x === x && selected.y === y;
              const alpha = 0.28 + 0.72 * Math.max(0, (c.agreement - 0.3) / 0.7);
              const label = `${xVar.label} ${tick(xKey, x)}, ${yVar.label} ${tick(yKey, y)}: ${actionLabel(schema, c.action)}, ${Math.round(c.agreement * 100)}% sure`;
              return (
                <button
                  key={`${String(x)}|${String(y)}`}
                  className="map-cell"
                  aria-pressed={isSel}
                  aria-label={label}
                  title={label}
                  tabIndex={onSelect ? 0 : -1}
                  onClick={() => onSelect?.(x, y)}
                  style={{
                    background: toneHex(schema, c.action) + Math.round(alpha * 255).toString(16).padStart(2, '0'),
                    aspectRatio: compact ? '1' : xVar.kind === 'number' ? '1' : '1.6',
                    cursor: onSelect ? 'pointer' : 'default',
                    borderRadius: compact ? 1 : 3,
                  }}
                >
                  {isSel && <span className="pin" />}
                </button>
              );
            }),
          )}
        </div>
        <span />
        <div className="axis" style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }} aria-hidden>
          {xVar.kind === 'number' ? (
            <>
              <span>{tick(xKey, map.xs[0])}</span>
              {!compact && <span style={{ color: 'var(--ink-2)' }}>{xVar.label}</span>}
              <span>{tick(xKey, map.xs[map.xs.length - 1])}</span>
            </>
          ) : (
            map.xs.map((x) => (
              <span key={String(x)} style={{ flex: 1, textAlign: 'center' }}>
                {compact ? '' : tick(xKey, x)}
              </span>
            ))
          )}
        </div>
      </div>
    </figure>
  );
}

export function MapLegend({ schema }: { schema: Schema }) {
  return (
    <div className="legend">
      {schema.actions.map((a) => (
        <span key={a.key}>
          <i className="swatch" style={{ background: toneHex(schema, a.key) }} />
          {a.label}
        </span>
      ))}
      <span style={{ color: 'var(--ink-3)' }}>Faded = unsure</span>
    </div>
  );
}

/** The two variables that best show the mentor's judgment: most important numbers first. */
export function defaultAxes(schema: Schema): [string, string] {
  const sorted = [...schema.variables].sort((a, b) => {
    const num = (v: typeof a) => (v.kind === 'number' ? 1 : 0);
    return num(b) - num(a) || b.importance - a.importance;
  });
  return [sorted[0].key, (sorted[1] ?? sorted[0]).key];
}
