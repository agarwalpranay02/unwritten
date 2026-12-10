// Computes src/data/results.json, the benchmark table shown on the landing page and in the README: npx vitest run -c vitest.tune.mts scripts/results.test.ts
import { it } from 'vitest';
import fs from 'node:fs';
import { ALL_TEMPLATES } from '../src/engine/templates';
import { runBenchmark } from '../src/engine/benchmark';
it('results', () => {
  const out: Record<string, unknown> = {};
  for (const t of ALL_TEMPLATES) {
    const r = runBenchmark(t.schema, t.truth, { runs: 10, budgets: [10, 20, 30, 40], seed: 2027 });
    out[t.id] = { mentor: t.mentorName, title: t.schema.title, testSize: r.testSize, runs: r.runs, seed: 2027, active: r.active, random: r.random };
  }
  fs.writeFileSync('src/data/results.json', JSON.stringify(out, null, 1));
});
