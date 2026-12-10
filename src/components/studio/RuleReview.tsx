'use client';
import { useMemo, useState } from 'react';
import type { Rule } from '@/engine/rules';
import { conditionMatches, describeRule } from '@/engine/rules';
import { cardLines } from '@/engine/describe';
import { fullGrid, randomScenario, scenarioDistance, scenarioKey } from '@/engine/scenario';
import { mulberry32, hashString } from '@/engine/rng';
import type { Answer, Scenario } from '@/engine/types';
import { newId, nowMs, type Pack } from '@/lib/db';
import { addAnswer } from '@/lib/packs';
import { Dialog, fillOf, toneOf } from '../ui';

/** Up to n unanswered situations covered by the rule, spread as far apart as possible. */
export function situationsInRule(pack: Pack, rule: Rule, n = 3): Scenario[] {
  const { schema } = pack;
  const rand = mulberry32(hashString(rule.id + pack.answers.length));
  const pool = fullGrid(schema, 5000) ?? Array.from({ length: 4000 }, () => randomScenario(schema, rand));
  const asked = new Set(pack.answers.map((a) => scenarioKey(schema, a.scenario)));
  const inside = pool.filter((s) => rule.conditions.every((c) => conditionMatches(c, s)) && !asked.has(scenarioKey(schema, s)));
  if (!inside.length) return [];
  const picked: Scenario[] = [inside[Math.floor(rand() * inside.length)]];
  while (picked.length < n && picked.length < inside.length) {
    let best = inside[0];
    let bestD = -1;
    for (const s of inside) {
      const d = Math.min(...picked.map((p) => scenarioDistance(schema, s, p)));
      if (d > bestD) [best, bestD] = [s, d];
    }
    if (bestD <= 0) break;
    picked.push(best);
  }
  return picked;
}

/**
 * The expert says a rule is not quite right. Instead of editing the rule by hand,
 * they answer a few concrete situations it covers; the answers retrain the model.
 */
export function RuleReview({ pack, rule, onClose, toast }: { pack: Pack; rule: Rule; onClose: () => void; toast: (m: string) => void }) {
  const { schema } = pack;
  const cards = useMemo(() => situationsInRule(pack, rule), [pack, rule]);
  const [i, setI] = useState(0);
  const d = describeRule(schema, rule);

  async function answer(action: string) {
    const a: Answer = { id: newId(), scenario: cards[i], action, ms: 0, reason: { kind: 'review', ruleId: rule.id }, at: nowMs() };
    await addAnswer(pack.id, a);
    if (i + 1 >= cards.length) {
      toast('Thanks. The rulebook has been relearned with your corrections.');
      onClose();
    } else setI(i + 1);
  }

  return (
    <Dialog title={`What’s not right about ${rule.id}?`} onClose={onClose}>
      <p className="rule" style={{ fontSize: '1rem', margin: '0 0 1rem' }}>
        <span className="when">{d.when.length ? 'When ' : 'Otherwise, '}</span>
        <span className="cond">{d.when.join(', and ')}</span>, <b style={{ fontVariationSettings: 'var(--linear)' }}>{d.then.toLowerCase()}</b>.
      </p>
      {cards.length === 0 ? (
        <p style={{ color: 'var(--ink-2)' }}>Every situation this rule covers has already been answered. It matches what {pack.mentorName} said.</p>
      ) : (
        <>
          <p style={{ color: 'var(--ink-2)', marginTop: 0 }}>
            Here {cards.length === 1 ? 'is a situation' : `are ${cards.length} situations`} the rule covers. What would {pack.mentorName} really do? ({i + 1} of {cards.length})
          </p>
          <div className="situation" style={{ boxShadow: 'none' }}>
            <ul style={{ marginTop: 0 }}>
              {cardLines(schema, cards[i]).map((l) => (
                <li key={l.key}>
                  <i className="dot" aria-hidden />
                  <span>{l.text}</span>
                </li>
              ))}
            </ul>
            <div className="actions" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              {schema.actions.map((a, k) => (
                <button
                  key={a.key}
                  className="action"
                  style={{ ['--tone' as string]: toneOf(schema, a.key), ['--fill' as string]: fillOf(schema, a.key) }}
                  onClick={() => answer(a.key)}
                >
                  <kbd>{k + 1}</kbd>
                  <b>{a.label}</b>
                  <span>{a.key === rule.action ? 'What the rule says' : a.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
