import type { Answer, QueryReason, Scenario, Schema, Value } from './types';
import { fitModel, predict, voteEntropy, type Model } from './model';
import { changedFields, fullGrid, oneChangeVariants, randomScenario, scenarioDistance, scenarioKey } from './scenario';
import { mulberry32, hashString } from './rng';

/**
 * Picks the next card to show the mentor.
 *
 * Three phases, from the counterfactual interviewing idea:
 *  1. Baseline: a typical situation.
 *  2. One change at a time: change a single detail of the baseline, most important details first.
 *     Where the answer flips, the engine has found a variable that matters.
 *  3. Active learning: score a pool of candidate cards and ask the most useful one:
 *     - committee disagreement (where the model is unsure),
 *     - boundary probes (the midpoint between two answered cards that differ in one number but got different answers),
 *     - novelty (far from every card asked so far).
 */

export type NextCard = { scenario: Scenario; reason: QueryReason; score: number };

/**
 * Tuned on the simulated mentors in templates.ts, 5 seeds each (tests/tune.test.ts).
 * oneChangeMax: how many single-change cards to ask right after the baseline. A long one-change
 * phase made the benchmark worse, so the engine starts with a short one and lets counterfactual
 * cards come from the pool (it always includes one-change variants of recent answers).
 */
export const QUERY_WEIGHTS = { disagreement: 0.7, novelty: 0.3, importance: 0, oneChangeMax: 0, density: 1, exploreEvery: 3, fullPool: 1 };
export const BOUNDARY_SHARE = 0.25;
export const BOUNDARY_PER_FIELD = 3;

/** After this many one-change cards, the engine switches to active learning. */
export function oneChangeBudget(schema: Schema): number {
  return Math.min(QUERY_WEIGHTS.oneChangeMax, schema.variables.length + 3);
}

export function nextCard(schema: Schema, answers: Answer[], seed = 11, model?: Model): NextCard | null {
  const asked = new Set(answers.map((a) => scenarioKey(schema, a.scenario)));
  const rand = mulberry32(seed ^ hashString(String(answers.length)));

  if (answers.length === 0) return { scenario: { ...schema.baseline }, reason: { kind: 'baseline' }, score: 1 };

  // Phase 2: one change at a time from the baseline, in order of importance.
  const oneChangeAsked = answers.filter((a) => a.reason.kind === 'one-change').length;
  if (oneChangeAsked < oneChangeBudget(schema)) {
    const byImportance = [...schema.variables].sort((a, b) => b.importance - a.importance);
    const variants = oneChangeVariants(schema, schema.baseline);
    // Round robin over variables, so each important variable gets a turn before any gets two.
    const queue: { scenario: Scenario; field: string }[] = [];
    const perVar = byImportance.map((v) => variants.filter((x) => x.field === v.key));
    for (let round = 0; queue.length < variants.length; round++) {
      let added = false;
      for (const list of perVar) {
        if (list[round]) {
          queue.push(extremeFirst(list, round));
          added = true;
        }
      }
      if (!added) break;
    }
    for (const q of queue) {
      if (asked.has(scenarioKey(schema, q.scenario))) continue;
      return {
        scenario: q.scenario,
        reason: { kind: 'one-change', field: q.field, from: schema.baseline[q.field], to: q.scenario[q.field] },
        score: 1,
      };
    }
  }

  const m = model ?? fitModel(schema, answers);

  // Phase 3a: boundary probes between two answers that differ in exactly one number.
  const probes: NextCard[] = [];
  for (let i = 0; i < answers.length; i++) {
    for (let j = i + 1; j < answers.length; j++) {
      const a = answers[i];
      const b = answers[j];
      if (a.action === b.action) continue;
      const diff = changedFields(schema, a.scenario, b.scenario);
      if (diff.length !== 1) continue;
      const v = schema.variables.find((x) => x.key === diff[0]);
      if (!v || v.kind !== 'number') continue;
      const lo = Math.min(a.scenario[v.key] as number, b.scenario[v.key] as number);
      const hi = Math.max(a.scenario[v.key] as number, b.scenario[v.key] as number);
      const resolution = (v.max - v.min) * 0.08;
      if (hi - lo <= resolution) continue;
      const mid = roundNice((lo + hi) / 2);
      if (mid <= lo || mid >= hi) continue;
      const scenario = { ...a.scenario, [v.key]: mid };
      if (asked.has(scenarioKey(schema, scenario))) continue;
      probes.push({ scenario, reason: { kind: 'boundary', field: v.key, low: lo, high: hi }, score: 0.9 + (hi - lo) / (v.max - v.min) / 10 });
    }
  }
  // Bisection is cheap and precise, but it only sharpens edges the engine already knows about.
  // Ration it to about one card in four, and at most a few per variable, so exploration still happens.
  const boundaryAsked = answers.filter((a) => a.reason.kind === 'boundary');
  const activeAsked = answers.filter((a) => a.reason.kind !== 'baseline' && a.reason.kind !== 'one-change').length;
  const perField = (k: string) => boundaryAsked.filter((a) => a.reason.kind === 'boundary' && a.reason.field === k).length;
  const open = probes.filter((p) => p.reason.kind === 'boundary' && perField(p.reason.field) < BOUNDARY_PER_FIELD);
  if (open.length && boundaryAsked.length <= activeAsked * BOUNDARY_SHARE) {
    open.sort((x, y) => y.score - x.score);
    return open[0];
  }

  // Phase 3b: score a candidate pool.
  const pool: Scenario[] = [];
  for (let i = 0; i < 300; i++) pool.push(randomScenario(schema, rand));
  if (QUERY_WEIGHTS.fullPool) {
    // Small packs: score every possible card, not a sample.
    const grid = fullGrid(schema, 4000);
    if (grid) pool.push(...grid);
  }
  if (QUERY_WEIGHTS.exploreEvery > 0 && activeAsked % QUERY_WEIGHTS.exploreEvery === QUERY_WEIGHTS.exploreEvery - 1) {
    // A plain sample from the space, so the engine never gets stuck polishing one corner.
    let far: NextCard | null = null;
    for (const s of pool.slice(0, 40)) {
      if (asked.has(scenarioKey(schema, s))) continue;
      const near = Math.min(1, ...answers.map((a) => scenarioDistance(schema, s, a.scenario)));
      if (!far || near > far.score) far = { scenario: s, reason: { kind: 'unexplored', novelty: near }, score: near };
    }
    if (far) return far;
  }
  const sample = pool.slice(0, 60);
  for (const a of answers.slice(-6)) for (const v of oneChangeVariants(schema, a.scenario)) pool.push(v.scenario);

  const maxImportance = Math.max(...schema.variables.map((v) => v.importance));
  let best: NextCard | null = null;
  const seen = new Set<string>();
  for (const s of pool) {
    const key = scenarioKey(schema, s);
    if (asked.has(key) || seen.has(key)) continue;
    seen.add(key);
    const p = predict(m, s);
    const h = voteEntropy(p, schema.actions.length);
    let nearest = 1;
    let nearestAnswer: Answer | null = null;
    for (const a of answers) {
      const d = scenarioDistance(schema, s, a.scenario);
      if (d < nearest) {
        nearest = d;
        nearestAnswer = a;
      }
    }
    const changed = nearestAnswer ? changedFields(schema, s, nearestAnswer.scenario) : [];
    const importance = changed.length
      ? changed.reduce((acc, k) => acc + (schema.variables.find((v) => v.key === k)?.importance ?? 1), 0) /
        changed.length /
        maxImportance
      : 0.5;
    let score = QUERY_WEIGHTS.disagreement * h + QUERY_WEIGHTS.novelty * nearest + QUERY_WEIGHTS.importance * importance;
    if (QUERY_WEIGHTS.density > 0) {
      // Information density: prefer cards that look like many other situations, not odd outliers.
      let sim = 0;
      for (const o of sample) sim += 1 - scenarioDistance(schema, s, o);
      score *= Math.pow(sim / sample.length, QUERY_WEIGHTS.density);
    }
    if (!best || score > best.score + 1e-12) {
      const reason: QueryReason =
        nearestAnswer && changed.length === 1
          ? { kind: 'one-change', field: changed[0], from: nearestAnswer.scenario[changed[0]], to: s[changed[0]] }
          : h >= 0.35
            ? { kind: 'disagreement', entropy: h }
            : { kind: 'unexplored', novelty: nearest };
      best = { scenario: s, reason, score };
    }
  }
  return best;
}

/** Random card, for the benchmark's baseline and for "surprise me". */
export function randomCard(schema: Schema, answers: Answer[], rand: () => number): NextCard | null {
  const asked = new Set(answers.map((a) => scenarioKey(schema, a.scenario)));
  for (let i = 0; i < 500; i++) {
    const s = randomScenario(schema, rand);
    if (!asked.has(scenarioKey(schema, s))) return { scenario: s, reason: { kind: 'random' }, score: 0 };
  }
  return null;
}

/** Within one variable's variants, ask the far end first: big changes reveal whether the variable matters at all. */
function extremeFirst(list: { scenario: Scenario; field: string }[], round: number) {
  if (list.length <= 2) return list[round];
  const order = [list.length - 1, 0, ...Array.from({ length: list.length - 2 }, (_, i) => i + 1)];
  return list[order[round] ?? round];
}

function roundNice(x: number): number {
  if (Math.abs(x) >= 100) return Math.round(x / 5) * 5;
  if (Math.abs(x) >= 10) return Math.round(x);
  return Math.round(x * 10) / 10;
}

export type { Value };
