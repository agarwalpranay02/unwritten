import { it } from 'vitest';
import { TEMPLATES } from '../src/engine/templates';
import { simulate, accuracy, testSet } from '../src/engine/benchmark';
import { QUERY_WEIGHTS, BOUNDARY_SHARE } from '../src/engine/query';
it('tune', () => {
  const configs = [
    { d: 0.7, n: 0.3, i: 0.0, oc: 0, de: 1, ex: 3, fp: 0 },
    { d: 0.7, n: 0.3, i: 0.0, oc: 0, de: 1, ex: 3, fp: 1 },
    { d: 0.7, n: 0.3, i: 0.0, oc: 0, de: 0, ex: 3, fp: 1 },
    { d: 0.85, n: 0.15, i: 0.0, oc: 0, de: 0, ex: 4, fp: 1 },
  ];
  const seeds = [31, 32, 33, 34, 35, 36];
  for (const c of configs) {
    Object.assign(QUERY_WEIGHTS, { disagreement: c.d, novelty: c.n, importance: c.i, oneChangeMax: c.oc, density: c.de, exploreEvery: c.ex, fullPool: c.fp });
    const out: string[] = [];
    for (const t of TEMPLATES) {
      const test = testSet(t.schema, 1, 600);
      for (const n of [15, 25, 40]) {
        let a = 0, r = 0;
        for (const sd of seeds) {
          a += accuracy(t.schema, simulate(t.schema, t.truth, 'active', n, sd * 97), t.truth, test);
          r += accuracy(t.schema, simulate(t.schema, t.truth, 'random', n, sd * 97), t.truth, test);
        }
        out.push(`${t.schema.id.slice(0,4)}@${n} ${(a/seeds.length).toFixed(2)}/${(r/seeds.length).toFixed(2)}`);
      }
    }
    console.log(JSON.stringify(c), out.join(' '));
  }
});
