import Dexie, { type EntityTable } from 'dexie';
import type { Answer, Schema } from '@/engine/types';

/** A pack is one expert, one decision, and every card they answered. It lives in the browser first. */
export type Pack = {
  id: string;
  mentorName: string;
  schema: Schema;
  answers: Answer[];
  /** Set when the pack started from a starter template; enables the simulated mentor. */
  templateId?: string;
  /** Opened pre-filled with simulated answers on a first visit. */
  demo?: boolean;
  createdAt: number;
  updatedAt: number;
  /** Row id once saved to the cloud. */
  cloudId?: string;
  /** Open remote interview (its link lets the expert answer on another device). */
  interviewId?: string;
  /** Rules the expert has confirmed, by signature. */
  confirmed?: string[];
  /** Successor test history. */
  quizzes?: { at: number; name: string; agreement: number; kappa: number }[];
};

export const db = new Dexie('unwritten') as Dexie & { packs: EntityTable<Pack, 'id'> };
db.version(1).stores({ packs: 'id, updatedAt' });

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function nowMs(): number {
  return Date.now();
}
