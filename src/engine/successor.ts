import type { Answer, Scenario, Schema } from './types';
import { fitModel, predict, type Model } from './model';
import { extractRules, ruleFor, type Rule } from './rules';
import { findFlips } from './insight';
import { cohenKappa, wilson } from './stats';
import { mulberry32, shuffle, hashString } from './rng';
import { scenarioKey } from './scenario';

/**
 * Successor mode: a new person answers cards, and we measure how close their
 * judgment is to the mentor's, rule by rule.
 */

export type QuizCard = { scenario: Scenario; expected: string; ruleId: string; kind: 'core' | 'edge' };

/**
 * A quiz that covers every rule at least once (core cards, the mentor's own answers),
 * plus edge cards just across a decision boundary (one small change that flips the action).
 */
export function buildQuiz(schema: Schema, answers: Answer[], size = 12, seed = 5): QuizCard[] {
  const model = fitModel(schema, answers);
  const rules = extractRules(schema, model.explainer, answers);
  const rand = mulberry32(seed ^ hashString(String(answers.length)));
  const byId = new Map(answers.map((a) => [a.id, a]));
  const cards: QuizCard[] = [];
  const used = new Set<string>();
  const add = (c: QuizCard) => {
    const k = scenarioKey(schema, c.scenario);
    if (used.has(k)) return false;
    used.add(k);
    cards.push(c);
    return true;
  };

  // Core: one consistent answer per rule, largest rules first.
  for (const r of rules) {
    const candidates = shuffle(rand, r.support.filter((id) => !r.exceptions.includes(id)));
    for (const id of candidates) {
      const a = byId.get(id)!;
      if (add({ scenario: a.scenario, expected: a.action, ruleId: r.id, kind: 'core' })) break;
    }
    if (cards.length >= Math.ceil(size * 0.6)) break;
  }

  // Edge: the smallest flip of a core card, where the model is confident about the new action.
  for (const c of shuffle(rand, cards.slice())) {
    if (cards.length >= size) break;
    const { flips } = findFlips(schema, model, c.scenario, 3);
    const f = flips.find((x) => x.agreement >= 0.7);
    if (!f) continue;
    const r = ruleFor(rules, f.scenario);
    add({ scenario: f.scenario, expected: f.action, ruleId: r?.id ?? c.ruleId, kind: 'edge' });
  }

  // Fill with remaining consistent answers.
  for (const a of shuffle(rand, answers)) {
    if (cards.length >= size) break;
    const r = ruleFor(rules, a.scenario);
    if (r && !r.exceptions.includes(a.id)) add({ scenario: a.scenario, expected: a.action, ruleId: r.id, kind: 'core' });
  }
  return shuffle(rand, cards);
}

export type Coaching = {
  ruleId: string;
  /** Cards the successor answered differently from the mentor under this rule. */
  misses: { scenario: Scenario; expected: string; given: string }[];
  hits: number;
};

export type SuccessorReport = {
  n: number;
  agree: number;
  agreement: ReturnType<typeof wilson>;
  kappa: number;
  coreAgreement: number;
  edgeAgreement: number;
  coaching: Coaching[];
};

export function scoreSuccessor(schema: Schema, quiz: QuizCard[], given: string[]): SuccessorReport {
  const n = Math.min(quiz.length, given.length);
  let agree = 0;
  let coreN = 0;
  let coreHit = 0;
  let edgeN = 0;
  let edgeHit = 0;
  const per = new Map<string, Coaching>();
  for (let i = 0; i < n; i++) {
    const q = quiz[i];
    const hit = q.expected === given[i];
    if (hit) agree++;
    if (q.kind === 'core') {
      coreN++;
      if (hit) coreHit++;
    } else {
      edgeN++;
      if (hit) edgeHit++;
    }
    const c = per.get(q.ruleId) ?? { ruleId: q.ruleId, misses: [], hits: 0 };
    if (hit) c.hits++;
    else c.misses.push({ scenario: q.scenario, expected: q.expected, given: given[i] });
    per.set(q.ruleId, c);
  }
  return {
    n,
    agree,
    agreement: wilson(agree, n),
    kappa: cohenKappa(
      quiz.slice(0, n).map((q) => q.expected),
      given.slice(0, n),
    ),
    coreAgreement: coreN ? coreHit / coreN : 0,
    edgeAgreement: edgeN ? edgeHit / edgeN : 0,
    coaching: [...per.values()].filter((c) => c.misses.length).sort((a, b) => b.misses.length - a.misses.length),
  };
}

export function rulesFor(schema: Schema, answers: Answer[]): { model: Model; rules: Rule[] } {
  const model = fitModel(schema, answers);
  return { model, rules: extractRules(schema, model.explainer, answers) };
}

export { predict };
