import type { Scenario, Schema, Value, Variable } from './types';

/**
 * A small CART decision tree for mixed variables.
 *
 * Splits are:
 *  - numbers: value <= threshold (thresholds are midpoints between observed values)
 *  - booleans: value === true
 *  - choices: value === option (one option against the rest)
 *
 * Trees stay shallow and readable on purpose: they are turned into rules a person reads.
 */

export type Split =
  | { kind: 'le'; field: string; threshold: number }
  | { kind: 'is'; field: string; value: Value };

export type TreeNode =
  | { leaf: true; action: string; counts: Record<string, number>; n: number }
  | { leaf: false; split: Split; yes: TreeNode; no: TreeNode; n: number; counts: Record<string, number> };

export type Sample = { scenario: Scenario; action: string; weight: number };

export type TreeOptions = {
  maxDepth: number;
  minLeaf: number;
  /** Variables the tree may split on. Defaults to all. */
  fields?: string[];
  /** Tie-break order for actions, so ties resolve the same way every time. */
  actionOrder: string[];
  /** If set, numeric thresholds are drawn at random inside each gap instead of at the midpoint. */
  rand?: () => number;
};

export function splitMatches(split: Split, s: Scenario): boolean {
  const v = s[split.field];
  if (split.kind === 'le') return (v as number) <= split.threshold;
  return v === split.value;
}

function counts(samples: Sample[]): Record<string, number> {
  const c: Record<string, number> = {};
  for (const s of samples) c[s.action] = (c[s.action] ?? 0) + s.weight;
  return c;
}

function gini(c: Record<string, number>): number {
  let total = 0;
  for (const k in c) total += c[k];
  if (total === 0) return 0;
  let sum = 0;
  for (const k in c) {
    const p = c[k] / total;
    sum += p * p;
  }
  return 1 - sum;
}

function total(c: Record<string, number>): number {
  let t = 0;
  for (const k in c) t += c[k];
  return t;
}

export function majority(c: Record<string, number>, order: string[]): string {
  let best = order[0];
  let bestCount = -1;
  for (const a of order) {
    const n = c[a] ?? 0;
    if (n > bestCount) {
      best = a;
      bestCount = n;
    }
  }
  return best;
}

function candidateSplits(variable: Variable, samples: Sample[], rand?: () => number): Split[] {
  if (variable.kind === 'number') {
    const values = Array.from(new Set(samples.map((s) => s.scenario[variable.key] as number))).sort((a, b) => a - b);
    const out: Split[] = [];
    for (let i = 0; i < values.length - 1; i++) {
      // Committee trees place each threshold at a random point inside the gap (as extra-trees do),
      // so they disagree exactly where no card has been answered yet.
      const t = rand ? 0.1 + 0.8 * rand() : 0.5;
      out.push({ kind: 'le', field: variable.key, threshold: values[i] + (values[i + 1] - values[i]) * t });
    }
    return out;
  }
  if (variable.kind === 'boolean') return [{ kind: 'is', field: variable.key, value: true }];
  const present = new Set(samples.map((s) => s.scenario[variable.key]));
  return variable.options.filter((o) => present.has(o.value)).map((o) => ({ kind: 'is', field: variable.key, value: o.value }));
}

export function buildTree(schema: Schema, samples: Sample[], options: TreeOptions, depth = 0): TreeNode {
  const c = counts(samples);
  const n = total(c);
  const action = majority(c, options.actionOrder);
  const pure = Object.keys(c).filter((k) => c[k] > 0).length <= 1;
  if (pure || depth >= options.maxDepth || n < options.minLeaf * 2) {
    return { leaf: true, action, counts: c, n };
  }
  const parentImpurity = gini(c);
  let best: { split: Split; gain: number; yes: Sample[]; no: Sample[] } | null = null;
  const allowed = options.fields ?? schema.variables.map((v) => v.key);
  for (const variable of schema.variables) {
    if (!allowed.includes(variable.key)) continue;
    for (const split of candidateSplits(variable, samples, options.rand)) {
      const yes: Sample[] = [];
      const no: Sample[] = [];
      for (const s of samples) (splitMatches(split, s.scenario) ? yes : no).push(s);
      const cy = counts(yes);
      const cn = counts(no);
      const ny = total(cy);
      const nn = total(cn);
      if (ny < options.minLeaf || nn < options.minLeaf) continue;
      const gain = parentImpurity - (ny / n) * gini(cy) - (nn / n) * gini(cn);
      // Strictly greater keeps the first-found split on ties, which keeps trees deterministic.
      if (gain > 1e-9 && (!best || gain > best.gain + 1e-12)) best = { split, gain, yes, no };
    }
  }
  if (!best) return { leaf: true, action, counts: c, n };
  return {
    leaf: false,
    split: best.split,
    yes: buildTree(schema, best.yes, options, depth + 1),
    no: buildTree(schema, best.no, options, depth + 1),
    n,
    counts: c,
  };
}

export function predictTree(node: TreeNode, s: Scenario): string {
  let cur = node;
  while (!cur.leaf) cur = splitMatches(cur.split, s) ? cur.yes : cur.no;
  return cur.action;
}

/** The leaf a scenario lands in, with the path of splits taken to reach it. */
export function leafPath(node: TreeNode, s: Scenario): { leaf: TreeNode & { leaf: true }; path: { split: Split; taken: boolean }[] } {
  const path: { split: Split; taken: boolean }[] = [];
  let cur = node;
  while (!cur.leaf) {
    const taken = splitMatches(cur.split, s);
    path.push({ split: cur.split, taken });
    cur = taken ? cur.yes : cur.no;
  }
  return { leaf: cur, path };
}

export function treeDepth(node: TreeNode): number {
  return node.leaf ? 0 : 1 + Math.max(treeDepth(node.yes), treeDepth(node.no));
}

export function leafCount(node: TreeNode): number {
  return node.leaf ? 1 : leafCount(node.yes) + leafCount(node.no);
}
