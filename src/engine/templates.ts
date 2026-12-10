import type { Scenario, Schema } from './types';

/**
 * Starter packs. Each has a schema and a "simulated mentor": a hidden rule set
 * used by the guided demo and the benchmark. They are written by hand, clearly
 * labelled as simulated in the app, and never presented as a real person's judgment.
 */

export type Template = {
  /** Unique per template; several templates can share one schema (two experts, one decision). */
  id: string;
  schema: Schema;
  mentorName: string;
  blurb: string;
  /** The simulated mentor's hidden judgment. */
  truth: (s: Scenario) => string;
};

const shop: Template = {
  id: 'shop-slow-stock',
  mentorName: 'Asha',
  blurb: 'Asha has run a neighbourhood grocery for 22 years. Her nephew takes over next month.',
  schema: {
    id: 'shop-slow-stock',
    title: 'Slow-moving stock',
    question: 'What do you do with this stock?',
    role: 'Shop owner',
    variables: [
      { kind: 'number', key: 'unsold', label: 'Days unsold', phrase: 'Unsold for {v} days', unit: 'days', min: 0, max: 365, levels: [7, 30, 60, 90, 180, 365], importance: 5 },
      { kind: 'number', key: 'expiry', label: 'Days to expiry', phrase: 'Expires in {v} days', unit: 'days', min: 0, max: 365, levels: [10, 30, 60, 120, 240, 365], importance: 5 },
      { kind: 'boolean', key: 'festival', label: 'Festival coming', yes: 'A festival is two weeks away', no: 'No festival coming up', importance: 4 },
      { kind: 'boolean', key: 'returns', label: 'Supplier takes returns', yes: 'Supplier takes returns', no: 'Supplier won’t take it back', importance: 4 },
      {
        kind: 'choice', key: 'margin', label: 'Margin', importance: 3,
        options: [
          { value: 'low', phrase: 'Thin margin' },
          { value: 'medium', phrase: 'Normal margin' },
          { value: 'high', phrase: 'Fat margin' },
        ],
      },
      { kind: 'boolean', key: 'cash', label: 'Cash is tight', yes: 'Cash is tight this month', no: 'Cash is comfortable', importance: 3 },
    ],
    actions: [
      { key: 'hold', label: 'Hold the price', hint: 'Keep it on the shelf at full price.', tone: 0 },
      { key: 'discount', label: 'Discount it', hint: 'Mark it down 10–20% to move it.', tone: 1 },
      { key: 'return', label: 'Send it back', hint: 'Return it to the supplier for credit.', tone: 2 },
      { key: 'clear', label: 'Clearance sale', hint: 'Sell it off at cost or below.', tone: 3 },
    ],
    baseline: { unsold: 60, expiry: 120, festival: false, returns: true, margin: 'medium', cash: false },
  },
  truth: (s) => {
    const unsold = s.unsold as number;
    const expiry = s.expiry as number;
    if (expiry <= 30) return s.returns ? 'return' : 'clear';
    if (s.festival && unsold < 180) return 'hold';
    if (unsold >= 180 && s.cash) return 'clear';
    if (unsold >= 90) {
      if (s.margin === 'high') return 'discount';
      return s.returns ? 'return' : 'discount';
    }
    return 'hold';
  },
};

const support: Template = {
  id: 'support-refunds',
  mentorName: 'Daniel',
  blurb: 'Daniel led customer support for 9 years. Three new agents start on Monday.',
  schema: {
    id: 'support-refunds',
    title: 'Refund requests',
    question: 'How do you handle this request?',
    role: 'Support lead',
    variables: [
      { kind: 'number', key: 'value', label: 'Order value', phrase: 'Order of ${v}', unit: 'USD', min: 0, max: 600, levels: [15, 40, 90, 180, 350, 600], importance: 5 },
      {
        kind: 'choice', key: 'issue', label: 'Issue', importance: 5,
        options: [
          { value: 'damaged', phrase: 'Arrived damaged' },
          { value: 'late', phrase: 'Arrived late' },
          { value: 'wrong', phrase: 'Wrong item sent' },
          { value: 'changed', phrase: 'Changed their mind' },
        ],
      },
      { kind: 'number', key: 'tenure', label: 'Customer for', phrase: 'Customer for {v} months', unit: 'months', min: 0, max: 60, levels: [1, 6, 12, 24, 48], importance: 3 },
      { kind: 'number', key: 'claims', label: 'Past claims', phrase: '{v} past claims this year', unit: 'claims', min: 0, max: 6, levels: [0, 1, 2, 4, 6], importance: 4 },
      { kind: 'boolean', key: 'photo', label: 'Photo proof', yes: 'Sent a photo', no: 'No photo', importance: 3 },
    ],
    actions: [
      { key: 'refund', label: 'Full refund', hint: 'Refund the order in full, no return needed.', tone: 1 },
      { key: 'replace', label: 'Replace it', hint: 'Ship a replacement at our cost.', tone: 0 },
      { key: 'credit', label: 'Store credit', hint: 'Offer partial store credit as goodwill.', tone: 4 },
      { key: 'escalate', label: 'Escalate', hint: 'Hand it to the lead before promising anything.', tone: 3 },
      { key: 'decline', label: 'Decline kindly', hint: 'Explain the policy and decline.', tone: 2 },
    ],
    baseline: { value: 90, issue: 'damaged', tenure: 12, claims: 0, photo: true },
  },
  truth: (s) => {
    const value = s.value as number;
    const claims = s.claims as number;
    if (claims >= 4) return 'escalate';
    if (s.issue === 'changed') return (s.tenure as number) >= 24 && value <= 180 ? 'credit' : 'decline';
    if (value > 300 && !s.photo) return 'escalate';
    if (s.issue === 'wrong' || (s.issue === 'damaged' && s.photo)) return value <= 40 ? 'refund' : 'replace';
    if (s.issue === 'late') return value <= 90 ? 'credit' : 'refund';
    return claims >= 2 ? 'escalate' : 'credit';
  },
};

const kitchen: Template = {
  id: 'kitchen-prep',
  mentorName: 'Marco',
  blurb: 'Marco ran this kitchen for 15 years. The new sous-chef plans prep from tomorrow.',
  schema: {
    id: 'kitchen-prep',
    title: 'Prep for tonight',
    question: 'How much do you prep?',
    role: 'Head chef',
    variables: [
      { kind: 'number', key: 'booked', label: 'Booked covers', phrase: '{v} covers booked', unit: 'covers', min: 0, max: 160, levels: [20, 45, 70, 100, 140], importance: 5 },
      {
        kind: 'choice', key: 'day', label: 'Day', importance: 4,
        options: [
          { value: 'weekday', phrase: 'A Tuesday' },
          { value: 'friday', phrase: 'A Friday' },
          { value: 'weekend', phrase: 'A Saturday' },
        ],
      },
      {
        kind: 'choice', key: 'weather', label: 'Weather', importance: 3,
        options: [
          { value: 'sunny', phrase: 'Warm and sunny' },
          { value: 'rain', phrase: 'Heavy rain forecast' },
        ],
      },
      { kind: 'boolean', key: 'event', label: 'Event nearby', yes: 'Concert two streets away', no: 'Nothing on nearby', importance: 4 },
      { kind: 'boolean', key: 'short', label: 'Short-staffed', yes: 'One cook called in sick', no: 'Full team in', importance: 3 },
    ],
    actions: [
      { key: 'light', label: 'Prep light', hint: 'Prep 70% of par and keep backups frozen.', tone: 4 },
      { key: 'normal', label: 'Prep to par', hint: 'Prep the standard levels.', tone: 0 },
      { key: 'heavy', label: 'Prep heavy', hint: 'Prep 130% of par, double the bestsellers.', tone: 1 },
      { key: 'limit', label: 'Cut the menu', hint: 'Run a shorter menu so the line keeps up.', tone: 3 },
    ],
    baseline: { booked: 70, day: 'weekday', weather: 'sunny', event: false, short: false },
  },
  truth: (s) => {
    const booked = s.booked as number;
    let demand = booked;
    if (s.day === 'weekend') demand += 30;
    if (s.day === 'friday') demand += 15;
    if (s.event) demand += 35;
    if (s.weather === 'rain') demand -= 20;
    if (s.short && demand >= 110) return 'limit';
    if (demand >= 120) return 'heavy';
    if (demand <= 50) return 'light';
    return 'normal';
  },
};

/** A second expert on the same decision: Asha's nephew, who learned the job at the counter. */
const shopNephew: Template = {
  id: 'shop-slow-stock-ravi',
  mentorName: 'Ravi',
  blurb: 'Asha’s nephew. He has worked the counter for a year and takes over the shop next month.',
  schema: shop.schema,
  truth: (s) => {
    const unsold = s.unsold as number;
    const expiry = s.expiry as number;
    if (expiry <= 30) return 'clear';
    if (unsold >= 180) return s.cash ? 'clear' : 'discount';
    if (unsold >= 60) return s.margin === 'low' && s.returns ? 'return' : 'discount';
    return 'hold';
  },
};

export const TEMPLATES: Template[] = [shop, support, kitchen];
/** Every simulated expert, including second experts on an existing decision. */
export const ALL_TEMPLATES: Template[] = [shop, shopNephew, support, kitchen];

export function templateById(id: string): Template | undefined {
  return ALL_TEMPLATES.find((t) => t.id === id);
}
