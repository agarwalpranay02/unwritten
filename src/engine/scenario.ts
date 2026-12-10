import type { Scenario, Schema, Value, Variable } from './types';
import { pick } from './rng';

/** Stable key for a scenario, independent of property order. */
export function scenarioKey(schema: Schema, s: Scenario): string {
  return schema.variables.map((v) => `${v.key}=${String(s[v.key])}`).join('|');
}

/** All values a variable can take on a card. */
export function levelsOf(v: Variable): Value[] {
  if (v.kind === 'number') return v.levels;
  if (v.kind === 'boolean') return [false, true];
  return v.options.map((o) => o.value);
}

/** Normalized distance between two values of one variable, 0 (same) to 1 (opposite ends). */
export function valueDistance(v: Variable, a: Value, b: Value): number {
  if (v.kind === 'number') {
    const span = v.max - v.min || 1;
    return Math.min(1, Math.abs((a as number) - (b as number)) / span);
  }
  return a === b ? 0 : 1;
}

/** Mean per-variable distance between two scenarios, 0..1. */
export function scenarioDistance(schema: Schema, a: Scenario, b: Scenario): number {
  let sum = 0;
  for (const v of schema.variables) sum += valueDistance(v, a[v.key], b[v.key]);
  return sum / schema.variables.length;
}

/** Variables whose values differ between two scenarios. */
export function changedFields(schema: Schema, a: Scenario, b: Scenario): string[] {
  return schema.variables.filter((v) => a[v.key] !== b[v.key]).map((v) => v.key);
}

export function randomScenario(schema: Schema, rand: () => number): Scenario {
  const s: Scenario = {};
  for (const v of schema.variables) s[v.key] = pick(rand, levelsOf(v));
  return s;
}

/** Every scenario that changes exactly one variable of `s` to another level. */
export function oneChangeVariants(schema: Schema, s: Scenario): { scenario: Scenario; field: string }[] {
  const out: { scenario: Scenario; field: string }[] = [];
  for (const v of schema.variables) {
    for (const value of levelsOf(v)) {
      if (value === s[v.key]) continue;
      out.push({ scenario: { ...s, [v.key]: value }, field: v.key });
    }
  }
  return out;
}

/** Number of cells in the full grid of card levels. */
export function gridSize(schema: Schema): number {
  return schema.variables.reduce((n, v) => n * levelsOf(v).length, 1);
}

/** The full grid of card levels, when it is small enough to enumerate. */
export function fullGrid(schema: Schema, limit = 50000): Scenario[] | null {
  if (gridSize(schema) > limit) return null;
  let rows: Scenario[] = [{}];
  for (const v of schema.variables) {
    const next: Scenario[] = [];
    for (const r of rows) for (const value of levelsOf(v)) next.push({ ...r, [v.key]: value });
    rows = next;
  }
  return rows;
}

/** Checks a scenario against the schema. Returns a list of problems, empty when valid. */
export function validateScenario(schema: Schema, s: Scenario): string[] {
  const problems: string[] = [];
  for (const v of schema.variables) {
    const value = s[v.key];
    if (value === undefined) {
      problems.push(`${v.key} is missing`);
      continue;
    }
    if (v.kind === 'number') {
      if (typeof value !== 'number' || Number.isNaN(value)) problems.push(`${v.key} must be a number`);
      else if (value < v.min || value > v.max) problems.push(`${v.key} must be between ${v.min} and ${v.max}`);
    } else if (v.kind === 'boolean') {
      if (typeof value !== 'boolean') problems.push(`${v.key} must be yes or no`);
    } else if (!v.options.some((o) => o.value === value)) {
      problems.push(`${v.key} must be one of ${v.options.map((o) => o.value).join(', ')}`);
    }
  }
  for (const key of Object.keys(s)) {
    if (!schema.variables.some((v) => v.key === key)) problems.push(`${key} is not a variable of this pack`);
  }
  return problems;
}
