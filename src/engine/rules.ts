import type { Answer, Scenario, Schema, Value, Variable } from './types';
import { splitMatches, type Split, type TreeNode } from './tree';

/**
 * Turns the explainer tree into a rulebook a person can read.
 *
 * Every leaf becomes one rule: the conditions on its path, merged per variable
 * (two thresholds on one number become a range), and the action at the leaf.
 * Each rule lists the answers that support it and those that contradict it.
 */

export type Condition =
  | { field: string; kind: 'range'; min: number | null; max: number | null }
  | { field: string; kind: 'is'; value: Value }
  | { field: string; kind: 'not'; values: Value[] };

export type Rule = {
  id: string;
  action: string;
  conditions: Condition[];
  /** Answers that land in this rule's region. */
  support: string[];
  /** Of those, the ones whose answer was a different action. */
  exceptions: string[];
  /** Support minus exceptions, over support. */
  purity: number;
};

export function extractRules(schema: Schema, tree: TreeNode, answers: Answer[]): Rule[] {
  const rules: Rule[] = [];
  const walk = (node: TreeNode, path: { split: Split; taken: boolean }[]) => {
    if (node.leaf) {
      const conditions = mergePath(schema, path);
      const inRegion = answers.filter((a) => path.every((p) => splitMatches(p.split, a.scenario) === p.taken));
      const exceptions = inRegion.filter((a) => a.action !== node.action).map((a) => a.id);
      rules.push({
        id: '',
        action: node.action,
        conditions,
        support: inRegion.map((a) => a.id),
        exceptions,
        purity: inRegion.length ? (inRegion.length - exceptions.length) / inRegion.length : 0,
      });
      return;
    }
    walk(node.yes, [...path, { split: node.split, taken: true }]);
    walk(node.no, [...path, { split: node.split, taken: false }]);
  };
  walk(tree, []);
  // Larger rules first, then by action order, so numbering is stable and meaningful.
  const order = schema.actions.map((a) => a.key);
  rules.sort((a, b) => b.support.length - a.support.length || order.indexOf(a.action) - order.indexOf(b.action));
  rules.forEach((r, i) => (r.id = `R${String(i + 1).padStart(2, '0')}`));
  return rules;
}

function mergePath(schema: Schema, path: { split: Split; taken: boolean }[]): Condition[] {
  const out: Condition[] = [];
  for (const v of schema.variables) {
    const steps = path.filter((p) => p.split.field === v.key);
    if (!steps.length) continue;
    if (v.kind === 'number') {
      let min: number | null = null;
      let max: number | null = null;
      for (const s of steps) {
        if (s.split.kind !== 'le') continue;
        if (s.taken) max = max === null ? s.split.threshold : Math.min(max, s.split.threshold);
        else min = min === null ? s.split.threshold : Math.max(min, s.split.threshold);
      }
      out.push({ field: v.key, kind: 'range', min, max });
    } else {
      const is = steps.find((s) => s.taken);
      if (is && is.split.kind === 'is') {
        out.push({ field: v.key, kind: 'is', value: is.split.value });
      } else {
        const excluded = steps.filter((s) => !s.taken && s.split.kind === 'is').map((s) => (s.split as { value: Value }).value);
        if (v.kind === 'boolean' && excluded.includes(true)) out.push({ field: v.key, kind: 'is', value: false });
        else if (v.kind === 'choice') {
          const left = v.options.map((o) => o.value).filter((x) => !excluded.includes(x));
          if (left.length === 1) out.push({ field: v.key, kind: 'is', value: left[0] });
          else out.push({ field: v.key, kind: 'not', values: excluded });
        }
      }
    }
  }
  return out;
}

export function conditionMatches(c: Condition, s: Scenario): boolean {
  const v = s[c.field];
  if (c.kind === 'range') {
    const n = v as number;
    return (c.min === null || n > c.min) && (c.max === null || n <= c.max);
  }
  if (c.kind === 'is') return v === c.value;
  return !c.values.includes(v);
}

export function ruleFor(rules: Rule[], s: Scenario): Rule | undefined {
  return rules.find((r) => r.conditions.every((c) => conditionMatches(c, s)));
}

/** Plain-language text for one condition, e.g. "unsold for more than 75 days". */
export function describeCondition(schema: Schema, c: Condition): string {
  const v = schema.variables.find((x) => x.key === c.field) as Variable;
  if (v.kind === 'number') {
    const unit = v.unit ? ` ${v.unit}` : '';
    // Thresholds sit between two card values. Say them as the card values the mentor actually saw:
    // "75" between 60 and 90 reads as "90 days or more" or "60 days or less".
    const levels = [...v.levels].sort((a, b) => a - b);
    const lowVal = c.kind === 'range' && c.min !== null ? (levels.find((l) => l > c.min!) ?? c.min) : null;
    const highVal = c.kind === 'range' && c.max !== null ? ([...levels].reverse().find((l) => l <= c.max!) ?? c.max) : null;
    const lo = lowVal !== null ? fmt(lowVal) : null;
    const hi = highVal !== null ? fmt(highVal) : null;
    let v_: string | null = null;
    let tail = '';
    if (lo && hi) v_ = lo === hi ? lo : `${lo} to ${hi}`;
    else if (lo) [v_, tail] = [lo, ' or more'];
    else if (hi) [v_, tail] = [hi, ' or less'];
    if (!v_) return v.label.toLowerCase();
    // Reuse the card's own wording: "Expires in {v} days" becomes "expires in 30 days or less".
    let text: string;
    if (v.unit && v.phrase.includes(`{v} ${v.unit}`)) text = v.phrase.replace(`{v} ${v.unit}`, `${v_} ${v.unit}${tail}`);
    else if (v.phrase.includes('{v}')) text = v.phrase.replace('{v}', v_ + tail);
    else text = `${v.label} ${v_}${unit}${tail}`;
    return text.charAt(0).toLowerCase() + text.slice(1);
  }
  if (v.kind === 'boolean') {
    const value = c.kind === 'is' ? c.value : !(c as { values: Value[] }).values.includes(true);
    return value ? v.yes.toLowerCase() : v.no.toLowerCase();
  }
  if (c.kind === 'is') return v.options.find((o) => o.value === c.value)?.phrase.toLowerCase() ?? String(c.value);
  const notList = (c as { values: Value[] }).values.map((x) => v.options.find((o) => o.value === x)?.phrase.toLowerCase() ?? String(x));
  return `not ${notList.join(' or ')}`;
}

export function describeRule(schema: Schema, r: Rule): { when: string[]; then: string } {
  const action = schema.actions.find((a) => a.key === r.action);
  return { when: r.conditions.map((c) => describeCondition(schema, c)), then: action?.label ?? r.action };
}

function fmt(n: number): string {
  if (Math.abs(n) >= 10) return String(Math.round(n));
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

/** Stable identity for a rule across refits: its action and its conditions. */
export function ruleSignature(r: Rule): string {
  return `${r.action}|${JSON.stringify(r.conditions)}`;
}
