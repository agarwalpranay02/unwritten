import { db, newId, type Pack } from './db';
import { TEMPLATES, templateById } from '@/engine/templates';
import DEMO from '@/data/demo-packs.json';
import type { Answer, Schema } from '@/engine/types';
import { PackBodyZ } from './cloud';

export async function createFromTemplate(templateId: string): Promise<Pack> {
  const t = templateById(templateId);
  if (!t) throw new Error(`No starter called ${templateId}`);
  const now = Date.now();
  const pack: Pack = {
    id: newId(),
    mentorName: t.mentorName,
    schema: structuredClone(t.schema),
    answers: [],
    templateId: t.id,
    createdAt: now,
    updatedAt: now,
  };
  await db.packs.add(pack);
  return pack;
}

export async function createCustom(mentorName: string, schema: Schema): Promise<Pack> {
  const now = Date.now();
  const pack: Pack = { id: newId(), mentorName, schema, answers: [], createdAt: now, updatedAt: now };
  await db.packs.add(pack);
  return pack;
}

export async function addAnswer(packId: string, answer: Answer) {
  await db.packs.where('id').equals(packId).modify((p) => {
    p.answers.push(answer);
    p.updatedAt = Date.now();
  });
}

export async function addAnswers(packId: string, answers: Answer[]) {
  await db.packs.where('id').equals(packId).modify((p) => {
    p.answers.push(...answers);
    p.updatedAt = Date.now();
  });
}

export async function removeAnswer(packId: string, answerId: string) {
  await db.packs.where('id').equals(packId).modify((p) => {
    p.answers = p.answers.filter((a) => a.id !== answerId);
    p.updatedAt = Date.now();
  });
}

export async function resetAnswers(packId: string) {
  await db.packs.update(packId, { answers: [], confirmed: [], demo: false, updatedAt: Date.now() });
}

export async function deletePack(packId: string) {
  await db.packs.delete(packId);
}

export async function recordQuiz(packId: string, q: { name: string; agreement: number; kappa: number }) {
  await db.packs.where('id').equals(packId).modify((p) => {
    p.quizzes = [...(p.quizzes ?? []), { ...q, at: Date.now() }];
  });
}

/**
 * First visit: open the studio on two filled demo packs (simulated Asha and her nephew Ravi),
 * so every view has something to show. Starting fresh is one click away.
 */
export async function ensureStarter(): Promise<Pack> {
  const any = await db.packs.orderBy('updatedAt').last();
  if (any) return any;
  let first: Pack | null = null;
  const now = Date.now();
  for (const [k, d] of (DEMO as { templateId: string; mentorName: string; answers: Answer[] }[]).entries()) {
    const t = templateById(d.templateId);
    if (!t) continue;
    const p: Pack = {
      id: newId(),
      mentorName: d.mentorName,
      schema: structuredClone(t.schema),
      answers: d.answers,
      templateId: t.id,
      demo: true,
      createdAt: now - k,
      updatedAt: now - k,
    };
    await db.packs.add(p);
    first ??= p;
  }
  return first ?? createFromTemplate(TEMPLATES[0].id);
}

export function exportPack(p: Pack): string {
  return JSON.stringify({ format: 'unwritten-pack@1', mentorName: p.mentorName, schema: p.schema, answers: p.answers, templateId: p.templateId }, null, 2);
}

export async function importPack(json: string): Promise<Pack> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('This file is not an Unwritten pack.');
  }
  const parsed = PackBodyZ.safeParse(raw);
  if (!parsed.success) throw new Error('This file is not an Unwritten pack.');
  const data = parsed.data;
  const now = Date.now();
  const pack: Pack = { id: newId(), mentorName: data.mentorName, schema: data.schema as Schema, answers: data.answers as Answer[], templateId: data.templateId, createdAt: now, updatedAt: now };
  await db.packs.add(pack);
  return pack;
}

/** Adds answers that arrived from a remote interview, skipping ones already here. Returns how many were new. */
export async function mergeAnswers(packId: string, incoming: Answer[]): Promise<number> {
  let added = 0;
  await db.packs.where('id').equals(packId).modify((p) => {
    const have = new Set(p.answers.map((a) => a.id));
    const fresh = incoming.filter((a) => !have.has(a.id));
    added = fresh.length;
    if (fresh.length) {
      p.answers.push(...fresh);
      p.updatedAt = Date.now();
    }
  });
  return added;
}
