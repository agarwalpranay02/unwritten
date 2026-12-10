import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/engine/templates';
import { fitModel, predict } from '../src/engine/model';
import { nextCard } from '../src/engine/query';
import { extractRules, ruleFor } from '../src/engine/rules';
import { findContradictions, findFlips, judgmentMap } from '../src/engine/insight';
import { wilson, cohenKappa, meanCI } from '../src/engine/stats';
import { buildQuiz, scoreSuccessor } from '../src/engine/successor';
import { simulate, accuracy, testSet } from '../src/engine/benchmark';
import { cardLines, reasonText } from '../src/engine/describe';
import { buildTree, predictTree } from '../src/engine/tree';
import type { Answer } from '../src/engine/types';

const shop = TEMPLATES[0];

function teach(t = shop, n = 30, seed = 3): Answer[] {
  return simulate(t.schema, t.truth, 'active', n, seed);
}

describe('stats', () => {
  it('wilson interval matches known value', () => {
    const w = wilson(8, 10);
    expect(w.p).toBeCloseTo(0.8);
    expect(w.low).toBeCloseTo(0.4902, 3);
    expect(w.high).toBeCloseTo(0.9433, 3);
  });
  it('kappa is 1 for perfect agreement and 0-ish for chance', () => {
    expect(cohenKappa(['a', 'b', 'a'], ['a', 'b', 'a'])).toBeCloseTo(1);
    expect(cohenKappa(['a', 'a', 'b', 'b'], ['a', 'b', 'a', 'b'])).toBeCloseTo(0);
  });
  it('meanCI contains the mean', () => {
    const c = meanCI([0.5, 0.7, 0.9]);
    expect(c.mean).toBeCloseTo(0.7);
    expect(c.low).toBeLessThan(0.7);
    expect(c.high).toBeGreaterThan(0.7);
  });
});

describe('tree', () => {
  it('fits a separable rule exactly', () => {
    const s = shop.schema;
    const samples = [0, 30, 60, 90, 180, 365].map((u) => ({ scenario: { ...s.baseline, unsold: u }, action: u >= 90 ? 'return' : 'hold', weight: 1 }));
    const tree = buildTree(s, samples, { maxDepth: 4, minLeaf: 1, actionOrder: s.actions.map((a) => a.key) });
    for (const x of samples) expect(predictTree(tree, x.scenario)).toBe(x.action);
  });
});

describe('query', () => {
  it('starts at the baseline', () => {
    expect(nextCard(shop.schema, [])?.reason.kind).toBe('baseline');
  });
  it('one-change cards really differ from an answered card in one detail', () => {
    const ans = teach(shop, 40);
    for (const a of ans) {
      if (a.reason.kind !== 'one-change') continue;
      const field = a.reason.field;
      const twin = ans.find((b) => b !== a && shop.schema.variables.every((v) => v.key === field || b.scenario[v.key] === a.scenario[v.key]));
      expect(twin).toBeDefined();
    }
  });
  it('is deterministic', () => {
    const a = teach(shop, 20, 9).map((x) => JSON.stringify(x.scenario));
    const b = teach(shop, 20, 9).map((x) => JSON.stringify(x.scenario));
    expect(a).toEqual(b);
  });
  it('never repeats a card', () => {
    const ans = teach(shop, 40);
    const keys = new Set(ans.map((a) => JSON.stringify(a.scenario)));
    expect(keys.size).toBe(ans.length);
  });
});

describe('model and rules', () => {
  for (const t of TEMPLATES) {
    it(`learns ${t.schema.id} to at least 70% from 35 cards`, () => {
      const ans = teach(t, 35);
      const acc = accuracy(t.schema, ans, t.truth, testSet(t.schema, 1, 800));
      expect(acc).toBeGreaterThan(0.7);
    });
  }
  it('every situation is covered by exactly one rule that agrees with the explainer', () => {
    const ans = teach();
    const m = fitModel(shop.schema, ans);
    const rules = extractRules(shop.schema, m.explainer, ans);
    for (const s of testSet(shop.schema, 4, 200)) {
      const matching = rules.filter((r) => ruleFor([r], s));
      expect(matching).toHaveLength(1);
      expect(matching[0].action).toBe(predictTree(m.explainer, s));
    }
  });
});

describe('insight', () => {
  it('flags a contradiction', () => {
    const ans = teach(shop, 12);
    const dup = { ...ans[0], id: 'dup', action: ans[0].action === 'hold' ? 'clear' : 'hold' };
    expect(findContradictions(shop.schema, [...ans, dup]).length).toBeGreaterThan(0);
  });
  it('flips change the prediction', () => {
    const ans = teach();
    const m = fitModel(shop.schema, ans);
    const { base, flips } = findFlips(shop.schema, m, shop.schema.baseline);
    for (const f of flips) expect(predict(m, f.scenario).action).not.toBe(base.action);
  });
  it('judgment map has a full grid', () => {
    const ans = teach();
    const m = fitModel(shop.schema, ans);
    const map = judgmentMap(shop.schema, m, shop.schema.baseline, 'unsold', 'expiry', 10);
    expect(map.cells.length).toBe(map.xs.length * map.ys.length);
  });
});

describe('successor', () => {
  it('a perfect successor scores 100% with kappa 1', () => {
    const ans = teach();
    const quiz = buildQuiz(shop.schema, ans);
    const r = scoreSuccessor(shop.schema, quiz, quiz.map((q) => q.expected));
    expect(r.agreement.p).toBe(1);
    expect(r.coaching).toHaveLength(0);
  });
});

describe('benchmark', () => {
  it('active questioning is at least as good as random, averaged over seeds', () => {
    for (const t of TEMPLATES) {
      const test = testSet(t.schema, 1, 500);
      let a = 0, r = 0;
      for (const sd of [21, 22, 23, 24]) {
        a += accuracy(t.schema, simulate(t.schema, t.truth, 'active', 30, sd), t.truth, test);
        r += accuracy(t.schema, simulate(t.schema, t.truth, 'random', 30, sd), t.truth, test);
      }
      expect(a / 4).toBeGreaterThan(r / 4 - 0.02);
    }
  });
});

describe('describe', () => {
  it('writes plain card text', () => {
    const lines = cardLines(shop.schema, shop.schema.baseline);
    expect(lines[0].text).toBe('Unsold for 60 days');
    expect(reasonText(shop.schema, { kind: 'baseline' })).toMatch(/typical/);
  });
});
