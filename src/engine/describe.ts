import type { QueryReason, Scenario, Schema, Value } from './types';

/** Card lines, one per variable, in the order the schema lists them. */
export function cardLines(schema: Schema, s: Scenario): { key: string; text: string }[] {
  return schema.variables.map((v) => ({ key: v.key, text: valuePhrase(schema, v.key, s[v.key]) }));
}

export function valuePhrase(schema: Schema, key: string, value: Value): string {
  const v = schema.variables.find((x) => x.key === key);
  if (!v) return String(value);
  if (v.kind === 'number') return v.phrase.replace('{v}', fmtNumber(value as number));
  if (v.kind === 'boolean') return value ? v.yes : v.no;
  return v.options.find((o) => o.value === value)?.phrase ?? String(value);
}

export function shortValue(schema: Schema, key: string, value: Value): string {
  const v = schema.variables.find((x) => x.key === key);
  if (!v) return String(value);
  if (v.kind === 'number') return `${fmtNumber(value as number)}${v.unit ? ` ${v.unit}` : ''}`;
  if (v.kind === 'boolean') return value ? 'yes' : 'no';
  return v.options.find((o) => o.value === value)?.phrase ?? String(value);
}

/** Plain-language answer to "why this card?". */
export function reasonText(schema: Schema, r: QueryReason): string {
  const label = (k: string) => schema.variables.find((v) => v.key === k)?.label.toLowerCase() ?? k;
  switch (r.kind) {
    case 'baseline':
      return 'A typical situation, to start from.';
    case 'one-change':
      return `Same as a card you already answered, with one change: ${label(r.field)} is now ${shortValue(schema, r.field, r.to)}. Does that change your answer?`;
    case 'boundary':
      return `You answered differently at ${fmtNumber(r.low)} and ${fmtNumber(r.high)} for ${label(r.field)}. This card sits in between, to find where your decision flips.`;
    case 'disagreement':
      return `The model can’t agree with itself on this one (${Math.round(r.entropy * 100)}% split). Your answer settles it.`;
    case 'unexplored':
      return 'A combination unlike anything you’ve answered yet.';
    case 'contradiction-check':
      return 'You answered a very similar card differently. Which one is right?';
    case 'random':
      return 'A random situation.';
    case 'review':
      return `A correction: the expert said rule ${r.ruleId} wasn’t quite right.`;
  }
}

export function fmtNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1).replace(/\.0$/, '');
}
