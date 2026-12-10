// Regenerates src/data/demo-packs.json: npx vitest run -c vitest.tune.mts scripts/demo-packs.test.ts
// The studio opens on these so every view has something to show; all answers come from simulated experts.
import { it } from 'vitest';
import fs from 'node:fs';
import { templateById } from '../src/engine/templates';
import { simulate } from '../src/engine/benchmark';
import { fitModel, predict } from '../src/engine/model';

function pack(templateId: string, n: number, seed: number) {
  const t = templateById(templateId)!;
  const answers = simulate(t.schema, t.truth, 'active', n, seed);
  answers.forEach((a, i) => {
    a.id = `demo-${templateId}-${i}`;
    a.simulated = true;
    a.ms = 1800 + ((i * 7919) % 3200);
    a.at = Date.UTC(2026, 11, 1) + i * 9000;
    if (i >= 3) a.guess = predict(fitModel(t.schema, answers.slice(0, i)), a.scenario).action;
  });
  return { templateId, mentorName: t.mentorName, answers };
}
it('demo packs', () => {
  fs.writeFileSync('src/data/demo-packs.json', JSON.stringify([pack('shop-slow-stock', 24, 5), pack('shop-slow-stock-ravi', 30, 6)]));
});
