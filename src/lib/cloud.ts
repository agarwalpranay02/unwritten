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
