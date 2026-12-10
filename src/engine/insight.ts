import type { Answer, Scenario, Schema, Value } from './types';
import { predict, type Model } from './model';
import { changedFields, levelsOf, scenarioDistance, scenarioKey } from './scenario';

/**
 * Contradictions, flips and the judgment map.
 */

export type Contradiction = {
  a: Answer;
  b: Answer;
  /** Variables that differ between the two cards. Empty means the very same card got two answers. */
  differences: string[];
  distance: number;
};

/**
 * Two answers that look alike but chose different actions.
 * Identical cards are always flagged. Near-identical cards are flagged when the only
 * differences are small moves on numeric variables, which usually means the mentor
 * is using a detail the pack does not capture yet, or answered in a hurry.
 */
export function findContradictions(schema: Schema, answers: Answer[], maxDistance = 0.06): Contradiction[] {
  const out: Contradiction[] = [];
  for (let i = 0; i < answers.length; i++) {
    for (let j = i + 1; j < answers.length; j++) {
      const a = answers[i];
      const b = answers[j];
      if (a.action === b.action) continue;
      const differences = changedFields(schema, a.scenario, b.scenario);
      const onlyNumbers = differences.every((k) => schema.variables.find((v) => v.key === k)?.kind === 'number');
      const distance = scenarioDistance(schema, a.scenario, b.scenario);
      if (differences.length === 0 || (onlyNumbers && distance <= maxDistance)) out.push({ a, b, differences, distance });
    }
  }
  return out.sort((x, y) => x.distance - y.distance);
}

export type Flip = {
  changes: { field: string; from: Value; to: Value }[];
  scenario: Scenario;
  action: string;
  agreement: number;
  /** How big the change is, 0..1. Smaller flips come first. */
  size: number;
};

/**
 * The smallest changes to a situation that change what the mentor would do.
 * Tries every single-variable change first, then pairs, and keeps the ones whose
 * predicted action differs from the original.
 */
export function findFlips(schema: Schema, model: Model, s: Scenario, limit = 6): { base: ReturnType<typeof predict>; flips: Flip[] } {
  const base = predict(model, s);
  const flips: Flip[] = [];
  const singles: Flip[] = [];
  for (const v of schema.variables) {
    for (const value of levelsOf(v)) {
      if (value === s[v.key]) continue;
      const next = { ...s, [v.key]: value };
      const p = predict(model, next);
      if (p.action !== base.action) {
        singles.push({
          changes: [{ field: v.key, from: s[v.key], to: value }],
          scenario: next,
          action: p.action,
          agreement: p.agreement,
          size: scenarioDistance(schema, s, next) * schema.variables.length,
        });
      }
    }
  }
  // Keep the smallest flip per variable and action.
  const bestSingle = new Map<string, Flip>();
  for (const f of singles) {
    const k = `${f.changes[0].field}->${f.action}`;
    const cur = bestSingle.get(k);
    if (!cur || f.size < cur.size) bestSingle.set(k, f);
  }
  flips.push(...bestSingle.values());

  if (flips.length < limit) {
    const flippedFields = new Set(flips.map((f) => f.changes[0].field));
    const vars = schema.variables.filter((v) => !flippedFields.has(v.key));
    const pairs: Flip[] = [];
    for (let i = 0; i < vars.length; i++) {
      for (let j = i + 1; j < vars.length; j++) {
        for (const vi of levelsOf(vars[i])) {
          if (vi === s[vars[i].key]) continue;
          for (const vj of levelsOf(vars[j])) {
            if (vj === s[vars[j].key]) continue;
            const next = { ...s, [vars[i].key]: vi, [vars[j].key]: vj };
            const p = predict(model, next);
            if (p.action === base.action) continue;
            pairs.push({
              changes: [
                { field: vars[i].key, from: s[vars[i].key], to: vi },
                { field: vars[j].key, from: s[vars[j].key], to: vj },
              ],
              scenario: next,
              action: p.action,
              agreement: p.agreement,
              size: scenarioDistance(schema, s, next) * schema.variables.length,
            });
          }
        }
      }
    }
    pairs.sort((a, b) => a.size - b.size);
    const seen = new Set<string>();
    for (const f of pairs) {
      const k = f.changes.map((c) => c.field).join('+') + '->' + f.action;
      if (seen.has(k)) continue;
      seen.add(k);
      flips.push(f);
      if (flips.length >= limit * 2) break;
    }
  }
  flips.sort((a, b) => a.changes.length - b.changes.length || a.size - b.size || b.agreement - a.agreement);
  return { base, flips: flips.slice(0, limit) };
}

export type MapCell = { x: Value; y: Value; action: string; agreement: number };

/**
 * The judgment map: the predicted action over two variables, with every other
 * variable held at the values of `anchor`. Numeric axes are sampled at `steps` points.
 */
export function judgmentMap(schema: Schema, model: Model, anchor: Scenario, xKey: string, yKey: string, steps = 24) {
  const axis = (key: string): Value[] => {
    const v = schema.variables.find((x) => x.key === key)!;
    if (v.kind !== 'number') return levelsOf(v);
    const out: number[] = [];
    for (let i = 0; i < steps; i++) {
      const x = v.min + ((v.max - v.min) * i) / (steps - 1);
      // Whole numbers when the range allows, so a clicked square reads "95 days", not "95.2 days".
      out.push(v.max - v.min >= steps ? Math.round(x) : Math.round(x * 10) / 10);
    }
    return out;
  };
  const xs = axis(xKey);
  const ys = axis(yKey);
  const cells: MapCell[] = [];
  for (const y of ys) {
    for (const x of xs) {
      const p = predict(model, { ...anchor, [xKey]: x, [yKey]: y });
      cells.push({ x, y, action: p.action, agreement: p.agreement });
    }
  }
  return { xs, ys, cells };
}

/** How sure the engine is overall: mean committee agreement over a set of situations. */
export function meanAgreement(model: Model, scenarios: Scenario[]): number {
  if (!scenarios.length) return 0;
  let sum = 0;
  for (const s of scenarios) sum += predict(model, s).agreement;
  return sum / scenarios.length;
}

export function uniqueAnswers(schema: Schema, answers: Answer[]): number {
  return new Set(answers.map((a) => scenarioKey(schema, a.scenario))).size;
}
