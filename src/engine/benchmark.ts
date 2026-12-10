import type { Answer, Scenario, Schema } from './types';
import { fitModel, predict } from './model';
import { nextCard, randomCard } from './query';
import { fullGrid, randomScenario } from './scenario';
import { mulberry32 } from './rng';
import { meanCI } from './stats';

/**
 * Does choosing cards actively learn a mentor's judgment with fewer questions
 * than choosing them at random? We test it against a simulated mentor whose
 * hidden rules we know, so accuracy can be measured on every situation.
 *
 * The result is development evidence about the method, not a claim about real people.
 */

export type Curve = { budget: number; mean: number; low: number; high: number }[];

export type BenchmarkResult = {
  active: Curve;
  random: Curve;
  budgets: number[];
  runs: number;
  testSize: number;
  /** Fewest questions each strategy needed to reach the target accuracy (mean curve), or null. */
  toTarget: { target: number; active: number | null; random: number | null };
};

export function testSet(schema: Schema, seed: number, max = 1500): Scenario[] {
  const grid = fullGrid(schema);
  if (grid && grid.length <= max) return grid;
  const rand = mulberry32(seed);
  const out: Scenario[] = [];
  for (let i = 0; i < max; i++) out.push(randomScenario(schema, rand));
  return out;
}

export function accuracy(schema: Schema, answers: Answer[], truth: (s: Scenario) => string, test: Scenario[]): number {
  const model = fitModel(schema, answers);
  let hit = 0;
  for (const s of test) if (predict(model, s).action === truth(s)) hit++;
  return hit / test.length;
}

export function simulate(
  schema: Schema,
  truth: (s: Scenario) => string,
  strategy: 'active' | 'random',
  budget: number,
  seed: number,
  onStep?: (n: number, answers: Answer[]) => void,
): Answer[] {
  const answers: Answer[] = [];
  const rand = mulberry32(seed);
  for (let i = 0; i < budget; i++) {
    const card = strategy === 'active' ? nextCard(schema, answers, seed + i) : randomCard(schema, answers, rand);
    if (!card) break;
    answers.push({ id: `${strategy}-${i}`, scenario: card.scenario, action: truth(card.scenario), ms: 0, reason: card.reason, at: i });
    onStep?.(answers.length, answers);
  }
  return answers;
}

export function runBenchmark(
  schema: Schema,
  truth: (s: Scenario) => string,
  opts: { runs?: number; budgets?: number[]; seed?: number; target?: number; onProgress?: (done: number, total: number) => void } = {},
): BenchmarkResult {
  const runs = opts.runs ?? 8;
  const budgets = opts.budgets ?? [5, 10, 15, 20, 25, 30, 40];
  const seed = opts.seed ?? 2027;
  const target = opts.target ?? 0.9;
  const test = testSet(schema, seed);
  const maxBudget = Math.max(...budgets);
  const scores: Record<'active' | 'random', number[][]> = { active: budgets.map(() => []), random: budgets.map(() => []) };
  const total = runs * 2;
  let done = 0;
  for (const strategy of ['active', 'random'] as const) {
    for (let r = 0; r < runs; r++) {
      simulate(schema, truth, strategy, maxBudget, seed * 31 + r * 101, (n, answers) => {
        const idx = budgets.indexOf(n);
        if (idx >= 0) scores[strategy][idx].push(accuracy(schema, answers.slice(), truth, test));
      });
      opts.onProgress?.(++done, total);
    }
  }
  const curve = (s: 'active' | 'random'): Curve =>
    budgets.map((b, i) => {
      const ci = meanCI(scores[s][i]);
      return { budget: b, mean: ci.mean, low: ci.low, high: ci.high };
    });
  const active = curve('active');
  const random = curve('random');
  const first = (c: Curve) => c.find((p) => p.mean >= target)?.budget ?? null;
  return { active, random, budgets, runs, testSize: test.length, toTarget: { target, active: first(active), random: first(random) } };
}
