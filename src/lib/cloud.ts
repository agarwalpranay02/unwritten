'use client';
import { createClient } from '@aws-amplifygen3/backend-client-js';
import { z } from 'zod';
import type { Pack } from './db';

/**
 * Optional cloud save and share, on an Amplify Gen 3 backend (Postgres + Data API + auth).
 * Everything else in Unwritten works without it: packs live in the browser first.
 * The URL and publishable key are inlined at build time (next.config.ts); the key only
 * grants the anon role, and row level security decides what each caller sees.
 */
const URL_ = process.env.AMPLIFY_BACKEND_URL ?? '';
const KEY = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '';

export const cloudEnabled = Boolean(URL_ && KEY);

let client: ReturnType<typeof createClient> | null = null;
export function backend() {
  if (!cloudEnabled) throw new Error('Cloud save is not set up for this copy of Unwritten.');
  client ??= createClient(URL_, KEY);
  return client;
}

const VariableZ = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('number'), key: z.string(), label: z.string(), phrase: z.string(), unit: z.string().optional(), min: z.number(), max: z.number(), levels: z.array(z.number()).min(2), importance: z.number() }),
  z.object({ kind: z.literal('boolean'), key: z.string(), label: z.string(), yes: z.string(), no: z.string(), importance: z.number() }),
  z.object({ kind: z.literal('choice'), key: z.string(), label: z.string(), options: z.array(z.object({ value: z.string(), phrase: z.string() })).min(2), importance: z.number() }),
]);
export const SchemaZ = z.object({
  id: z.string(),
  title: z.string().min(1).max(120),
  question: z.string().min(1).max(200),
  role: z.string().max(80),
  variables: z.array(VariableZ).min(1).max(12),
  actions: z.array(z.object({ key: z.string(), label: z.string(), hint: z.string(), tone: z.number() })).min(2).max(6),
  baseline: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});
export const PackBodyZ = z.object({
  format: z.literal('unwritten-pack@1'),
  mentorName: z.string().min(1).max(80),
  schema: SchemaZ,
  answers: z.array(z.any()).max(2000),
  templateId: z.string().optional(),
});
export type PackBody = z.infer<typeof PackBodyZ>;

export type CloudRow = { id: string; mentor_name: string; title: string; pack: PackBody; published: boolean; updated_at: string };

export async function currentUser(): Promise<{ id: string; email?: string } | null> {
  if (!cloudEnabled) return null;
  const { data } = await backend().auth.getSession();
  const u = data?.session?.user;
  return u ? { id: u.id, email: u.email ?? undefined } : null;
}

export async function signUp(email: string, password: string, name: string) {
  const { error } = await backend().auth.signUp.email({ email, password, name });
  if (error) throw new Error(authMessage(error));
}
export async function signIn(email: string, password: string) {
  const { error } = await backend().auth.signIn.email({ email, password });
  if (error) throw new Error(authMessage(error));
}
export async function signOut() {
  await backend().auth.signOut();
}

function authMessage(e: { code?: string; message?: string; status?: number }): string {
  if (e.status === 0) return 'Can’t reach the server. Check your connection and try again.';
  switch (e.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'That email and password don’t match an account.';
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return 'An account with that email already exists. Sign in instead.';
    case 'PASSWORD_TOO_SHORT':
      return 'Use a password of at least 8 characters.';
    default:
      return e.message ?? 'Sign-in failed. Try again.';
  }
}

function body(p: Pack): PackBody {
  return PackBodyZ.parse({ format: 'unwritten-pack@1', mentorName: p.mentorName, schema: p.schema, answers: p.answers, templateId: p.templateId });
}

/** Saves the pack to the signed-in user's cloud and publishes it, returning the row id for the share link. */
export async function savePack(p: Pack): Promise<string> {
  const row = { mentor_name: p.mentorName, title: p.schema.title, pack: body(p), published: true };
  if (p.cloudId) {
    const { data, error } = await backend().from('packs').update({ ...row, updated_at: new Date().toISOString() }).eq('id', p.cloudId).select('id');
    if (error) throw new Error(error.message);
    if (data && data.length) return p.cloudId;
  }
  const { data, error } = await backend().from('packs').insert(row).select('id').single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function listMyPacks(): Promise<CloudRow[]> {
  const u = await currentUser();
  if (!u) return [];
  const { data, error } = await backend().from('packs').select('id, mentor_name, title, pack, published, updated_at').eq('owner', u.id).order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as CloudRow[];
}

export async function fetchShared(id: string): Promise<CloudRow | null> {
  const { data, error } = await backend().from('packs').select('id, mentor_name, title, pack, published, updated_at').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as CloudRow;
  row.pack = PackBodyZ.parse(row.pack);
  return row;
}

/* ---------- Remote interviews ---------- */

export type InterviewRow = { id: string; mentor_name: string; schema: unknown; open: boolean; created_at: string };

const AnswerZ = z.object({
  id: z.string(),
  scenario: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  action: z.string(),
  ms: z.number(),
  reason: z.object({ kind: z.string() }).passthrough(),
  at: z.number(),
  guess: z.string().optional(),
  simulated: z.boolean().optional(),
});

/** Opens an interview for a pack and uploads the answers it already has, so the expert's device continues from there. */
export async function openInterview(p: Pack): Promise<string> {
  const { data, error } = await backend()
    .from('interviews')
    .insert({ mentor_name: p.mentorName, schema: SchemaZ.parse(p.schema), open: true })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  const id = (data as { id: string }).id;
  if (p.answers.length) {
    const rows = p.answers.map((a) => ({ interview_id: id, answer: a }));
    for (let i = 0; i < rows.length; i += 200) {
      const { error: e2 } = await backend().from('interview_answers').insert(rows.slice(i, i + 200));
      if (e2) throw new Error(e2.message);
    }
  }
  return id;
}

export async function setInterviewOpen(id: string, open: boolean) {
  const { error } = await backend().from('interviews').update({ open }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchInterview(id: string): Promise<InterviewRow | null> {
  const { data, error } = await backend().from('interviews').select('id, mentor_name, schema, open, created_at').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as InterviewRow;
  row.schema = SchemaZ.parse(row.schema);
  return row;
}

export async function fetchInterviewAnswers(id: string): Promise<z.infer<typeof AnswerZ>[]> {
  const { data, error } = await backend()
    .from('interview_answers')
    .select('answer, created_at')
    .eq('interview_id', id)
    .order('created_at', { ascending: true })
    .limit(2000);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { answer: unknown }[]).map((r) => AnswerZ.safeParse(r.answer)).filter((r) => r.success).map((r) => r.data!);
}

export async function sendInterviewAnswer(id: string, answer: unknown) {
  const { error } = await backend().from('interview_answers').insert({ interview_id: id, answer: AnswerZ.parse(answer) });
  if (error) throw new Error(error.message || 'Can’t reach the server. Check your connection and tap again.');
}
