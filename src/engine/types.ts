/**
 * Core types for the UNWRITTEN judgment engine.
 *
 * A "pack" captures one mentor's judgment about one kind of decision:
 * the variables a situation is described by, the actions they can take,
 * and the cards they answered.
 */

export type NumberVariable = {
  kind: 'number';
  key: string;
  label: string;
  /** Short phrase used on cards, e.g. "Unsold for {v} days". `{v}` is replaced by the value. */
  phrase: string;
  unit?: string;
  min: number;
  max: number;
  /** Representative values used to build cards. Sorted ascending. */
  levels: number[];
  /** How much this variable matters to the mentor, 1 (barely) to 5 (a lot). */
  importance: number;
};

export type BooleanVariable = {
  kind: 'boolean';
  key: string;
  label: string;
  /** Phrases for true and false. */
  yes: string;
  no: string;
  importance: number;
};

export type ChoiceVariable = {
  kind: 'choice';
  key: string;
  label: string;
  /** Allowed values with the phrase shown on a card for each. */
  options: { value: string; phrase: string }[];
  importance: number;
};

export type Variable = NumberVariable | BooleanVariable | ChoiceVariable;

export type Action = {
  key: string;
  label: string;
  /** One short sentence that explains the action to a successor. */
  hint: string;
  /** Index into the categorical palette. */
  tone: number;
};

export type Schema = {
  id: string;
  title: string;
  /** The question every card asks, e.g. "What do you do with this stock?" */
  question: string;
  /** Who the mentor is, in a few words. */
  role: string;
  variables: Variable[];
  actions: Action[];
  /** A typical situation. Counterfactual cards start by changing one detail of it. */
  baseline: Scenario;
};

export type Value = number | boolean | string;
export type Scenario = Record<string, Value>;

export type Answer = {
  id: string;
  scenario: Scenario;
  action: string;
  /** Milliseconds the mentor took to answer. Hesitation is a signal of a fuzzy boundary. */
  ms: number;
  /** Why this card was asked, for the "why this card?" disclosure. */
  reason: QueryReason;
  at: number;
  /** What the engine predicted before the mentor answered. Lets the studio show it learning. */
  guess?: string;
  /** Set when the answer came from a simulated mentor (starter packs), never from a person. */
  simulated?: boolean;
};

export type QueryReason =
  | { kind: 'baseline' }
  | { kind: 'one-change'; field: string; from: Value; to: Value }
  | { kind: 'boundary'; field: string; low: number; high: number }
  | { kind: 'disagreement'; entropy: number }
  | { kind: 'unexplored'; novelty: number }
  | { kind: 'contradiction-check'; otherId: string }
  | { kind: 'random' }
  /** The expert said a learned rule was wrong and answered this card to correct it. */
  | { kind: 'review'; ruleId: string };

export type Prediction = {
  action: string;
  /** Share of committee members that agree with the action, 0..1. */
  agreement: number;
  votes: Record<string, number>;
};
