import type { Answer, Prediction, Scenario, Schema } from './types';
import { buildTree, majority, predictTree, type Sample, type TreeNode } from './tree';
import { mulberry32, hashString } from './rng';

/**
 * The learner behind every pack.
 *
 * - `explainer`: one shallow tree on all answers. It becomes the rulebook.
 * - `committee`: bagged trees on bootstrap samples with random variable subsets.
 *   Where they disagree, the engine is unsure, and that is where it asks next.
 */
export type Model = {
  explainer: TreeNode;
  committee: TreeNode[];
  actionOrder: string[];
  answers: number;
};

export const MODEL_DEFAULTS = {
  committeeSize: 21,
  explainerDepth: 5,
  committeeDepth: 5,
  minLeaf: 1,
};

export function fitModel(schema: Schema, answers: Answer[], seed = 7): Model {
  const actionOrder = schema.actions.map((a) => a.key);
  const samples: Sample[] = answers.map((a) => ({ scenario: a.scenario, action: a.action, weight: 1 }));
  if (samples.length === 0) {
    const empty: TreeNode = { leaf: true, action: actionOrder[0], counts: {}, n: 0 };
    return { explainer: empty, committee: [], actionOrder, answers: 0 };
  }
  const explainer = buildTree(schema, samples, {
    maxDepth: MODEL_DEFAULTS.explainerDepth,
    minLeaf: MODEL_DEFAULTS.minLeaf,
    actionOrder,
  });

  // The seed depends on the answers, so the same answers always give the same committee.
  const rand = mulberry32(seed ^ hashString(answers.map((a) => a.id + a.action).join(',')));
  const keys = schema.variables.map((v) => v.key);
  const subsetSize = Math.max(2, Math.ceil(keys.length * 0.7));
  const committee: TreeNode[] = [];
  for (let m = 0; m < MODEL_DEFAULTS.committeeSize; m++) {
    const boot: Sample[] = [];
    for (let i = 0; i < samples.length; i++) boot.push(samples[Math.floor(rand() * samples.length)]);
    const fields = keys
      .map((k) => ({ k, r: rand() }))
      .sort((a, b) => a.r - b.r)
      .slice(0, subsetSize)
      .map((x) => x.k);
    committee.push(
      buildTree(schema, boot, {
        maxDepth: MODEL_DEFAULTS.committeeDepth,
        minLeaf: MODEL_DEFAULTS.minLeaf,
        fields,
        actionOrder,
        rand,
      }),
    );
  }
  return { explainer, committee, actionOrder, answers: answers.length };
}

export function predict(model: Model, s: Scenario): Prediction {
  if (model.answers === 0) return { action: model.actionOrder[0], agreement: 0, votes: {} };
  const votes: Record<string, number> = {};
  for (const tree of model.committee) {
    const a = predictTree(tree, s);
    votes[a] = (votes[a] ?? 0) + 1;
  }
  // The explainer gets one extra vote, so the answer shown agrees with the rulebook on ties.
  const ex = predictTree(model.explainer, s);
  votes[ex] = (votes[ex] ?? 0) + 1;
  const action = majority(votes, [ex, ...model.actionOrder.filter((a) => a !== ex)]);
  const totalVotes = model.committee.length + 1;
  return { action, agreement: (votes[action] ?? 0) / totalVotes, votes };
}

/** Normalized vote entropy, 0 (all agree) to 1 (evenly split across all actions). */
export function voteEntropy(p: Prediction, actionCount: number): number {
  const totalVotes = Object.values(p.votes).reduce((a, b) => a + b, 0);
  if (totalVotes === 0 || actionCount < 2) return 1;
  let h = 0;
  for (const k in p.votes) {
    const q = p.votes[k] / totalVotes;
    if (q > 0) h -= q * Math.log(q);
  }
  return h / Math.log(Math.min(actionCount, totalVotes));
}
