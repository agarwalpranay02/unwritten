'use client';
import { useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { TEMPLATES } from '@/engine/templates';
import type { Action, Schema, Variable } from '@/engine/types';
import type { Pack } from '@/lib/db';
import { createCustom, createFromTemplate, deletePack, importPack } from '@/lib/packs';
import { Dialog } from '../ui';

export function Packs({ packs, current, onOpen, toast }: { packs: Pack[]; current?: string; onOpen: (id: string) => void; toast: (m: string) => void }) {
  const [building, setBuilding] = useState(false);
  const [confirm, setConfirm] = useState<Pack | null>(null);
  const file = useRef<HTMLInputElement>(null);

  if (building)
    return (
      <Builder
        onCancel={() => setBuilding(false)}
        onCreate={async (name, schema) => {
          const p = await createCustom(name, schema);
          setBuilding(false);
          onOpen(p.id);
        }}
      />
    );

  return (
    <div style={{ display: 'grid', gap: '2rem' }}>
      <section>
        <h2 style={{ fontSize: 'var(--step-1)', margin: '0 0 0.75rem' }}>Your packs</h2>
        <div className="rulebook">
          {packs.map((p) => (
            <article key={p.id} className="rule-card" style={p.id === current ? { borderColor: 'var(--ink)' } : undefined}>
              <div style={{ display: 'flex', gap: '0.7rem', alignItems: 'center' }}>
                <span className="badge" style={{ width: '2.3rem', height: '2.3rem', fontSize: '1rem', fontVariationSettings: 'var(--linear)', fontWeight: 820 }}>
                  {p.mentorName.slice(0, 1).toUpperCase()}
                </span>
                <div>
                <div style={{ fontWeight: 650 }}>{p.mentorName}</div>
                <div className="sub">{p.schema.title}</div>
                </div>
              </div>
              <div className="meta">
                <span>{p.answers.length} cards</span>
                <span>{new Date(p.updatedAt).toLocaleDateString()}</span>
                {p.templateId && <span>simulated</span>}
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button className="btn btn-small" onClick={() => onOpen(p.id)} disabled={p.id === current}>
                  {p.id === current ? 'Open now' : 'Open'}
                </button>
                <button className="btn btn-small btn-quiet" onClick={() => setConfirm(p)} aria-label={`Delete ${p.mentorName}’s pack`}>
                  <Trash2 size={15} aria-hidden /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: 'var(--step-1)', margin: '0 0 0.75rem' }}>Start a new one</h2>
        <div className="rulebook">
          <article className="rule-card" style={{ background: 'var(--p2)' }}>
            <div style={{ fontWeight: 800, fontSize: '1.2rem', letterSpacing: '-0.02em' }}>Your own expert</div>
            <p className="sub" style={{ margin: 0 }}>
              Describe one decision they make often: what they look at, and what they can do. Takes about five minutes.
            </p>
            <div>
              <button className="btn btn-small btn-primary" onClick={() => setBuilding(true)}>
                <Plus size={15} aria-hidden /> Describe a decision
              </button>
            </div>
          </article>
          {TEMPLATES.map((t) => (
            <article key={t.schema.id} className="rule-card">
              <div>
                <div style={{ fontWeight: 650 }}>
                  {t.mentorName}: {t.schema.title.toLowerCase()}
                </div>
                <p className="sub" style={{ margin: '0.25rem 0 0' }}>{t.blurb}</p>
              </div>
              <div>
                <button
                  className="btn btn-small"
                  onClick={async () => {
                    const p = await createFromTemplate(t.schema.id);
                    onOpen(p.id);
                  }}
                >
                  Try with simulated {t.mentorName}
                </button>
              </div>
            </article>
          ))}
          <article className="rule-card">
            <div style={{ fontWeight: 650 }}>A pack file</div>
            <p className="sub" style={{ margin: 0 }}>Open a .unwritten.json file someone sent you.</p>
            <div>
              <input
                ref={file}
                type="file"
                accept=".json,application/json"
                className="visually-hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const p = await importPack(await f.text());
                    onOpen(p.id);
                  } catch (x) {
                    toast((x as Error).message);
                  }
                  e.target.value = '';
                }}
              />
              <button className="btn btn-small" onClick={() => file.current?.click()}>
                <Upload size={15} aria-hidden /> Open a file
              </button>
            </div>
          </article>
        </div>
      </section>

      {confirm && (
        <Dialog title={`Delete ${confirm.mentorName}’s pack?`} onClose={() => setConfirm(null)}>
          <p style={{ color: 'var(--ink-2)' }}>
            This removes the pack and its {confirm.answers.length} answers from this browser. It can’t be undone. A share link you made stays online.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
              onClick={async () => {
                await deletePack(confirm.id);
                setConfirm(null);
                // Deleting the open pack moves the studio to the next one (or a fresh starter).
                if (confirm.id === current) {
                  const next = packs.find((p) => p.id !== confirm.id);
                  onOpen(next ? next.id : (await createFromTemplate(TEMPLATES[0].schema.id)).id);
                }
                toast('Pack deleted.');
              }}
            >
              Delete pack
            </button>
            <button className="btn btn-quiet" onClick={() => setConfirm(null)}>
              Keep it
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

type DraftVar = { kind: Variable['kind']; label: string; a: string; b: string; min: string; max: string; unit: string; options: string; importance: number };

const blankVar = (kind: Variable['kind'] = 'number'): DraftVar => ({ kind, label: '', a: '', b: '', min: '0', max: '100', unit: '', options: '', importance: 3 });

function niceLevels(min: number, max: number): number[] {
  const out = new Set<number>();
  for (let i = 0; i < 5; i++) {
    const v = min + ((max - min) * i) / 4;
    out.add(Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  }
  return [...out].sort((x, y) => x - y);
}

function keyOf(label: string, i: number) {
  return (label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'v') + '_' + i;
}

export function draftToSchema(title: string, question: string, role: string, vars: DraftVar[], acts: { label: string; hint: string }[]): Schema | string {
  if (!title.trim() || !question.trim()) return 'Name the decision and the question first.';
  const variables: Variable[] = [];
  for (const [i, d] of vars.entries()) {
    if (!d.label.trim()) return `Detail ${i + 1} needs a name.`;
    const key = keyOf(d.label, i);
    if (d.kind === 'number') {
      const min = Number(d.min);
      const max = Number(d.max);
      if (!(max > min)) return `“${d.label}”: the highest value has to be above the lowest.`;
      variables.push({ kind: 'number', key, label: d.label.trim(), phrase: d.a.includes('{v}') ? d.a : `${d.label.trim()}: {v}${d.unit ? ' ' + d.unit : ''}`, unit: d.unit || undefined, min, max, levels: niceLevels(min, max), importance: d.importance });
    } else if (d.kind === 'boolean') {
      variables.push({ kind: 'boolean', key, label: d.label.trim(), yes: d.a.trim() || `${d.label.trim()}: yes`, no: d.b.trim() || `${d.label.trim()}: no`, importance: d.importance });
    } else {
      const opts = d.options.split(',').map((o) => o.trim()).filter(Boolean);
      if (opts.length < 2) return `“${d.label}”: list at least two options, separated by commas.`;
      variables.push({ kind: 'choice', key, label: d.label.trim(), options: opts.map((o) => ({ value: o.toLowerCase(), phrase: o })), importance: d.importance });
    }
  }
  if (!variables.length) return 'Add at least one detail they look at.';
  const actions: Action[] = acts
    .filter((a) => a.label.trim())
    .map((a, i) => ({ key: keyOf(a.label, i), label: a.label.trim(), hint: a.hint.trim() || a.label.trim(), tone: i }));
  if (actions.length < 2) return 'Add at least two things they could do.';
  const baseline: Schema['baseline'] = {};
  for (const v of variables) baseline[v.key] = v.kind === 'number' ? v.levels[Math.floor(v.levels.length / 2)] : v.kind === 'boolean' ? false : v.options[0].value;
  return { id: `custom-${Date.now()}`, title: title.trim(), question: question.trim(), role: role.trim() || 'Expert', variables, actions, baseline };
}

function Builder({ onCreate, onCancel }: { onCreate: (name: string, s: Schema) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [vars, setVars] = useState<DraftVar[]>([blankVar('number'), blankVar('boolean')]);
  const [acts, setActs] = useState([{ label: '', hint: '' }, { label: '', hint: '' }, { label: '', hint: '' }]);
  const [err, setErr] = useState<string | null>(null);
  const setVar = (i: number, patch: Partial<DraftVar>) => setVars(vars.map((v, k) => (k === i ? { ...v, ...patch } : v)));

  return (
    <form
      className="builder"
      onSubmit={(e) => {
        e.preventDefault();
        const s = draftToSchema(title, question, role, vars, acts);
        if (typeof s === 'string') return setErr(s);
        if (!name.trim()) return setErr('Who is the expert? Add their name.');
        onCreate(name.trim(), s);
      }}
    >
      <section className="panel" style={{ display: 'grid', gap: '0.9rem', gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))' }}>
        <div className="field">
          <label htmlFor="b-name">Expert’s name</label>
          <input id="b-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Meera" />
        </div>
        <div className="field">
          <label htmlFor="b-role">Their role</label>
          <input id="b-role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Senior loan officer" />
        </div>
        <div className="field">
          <label htmlFor="b-title">The decision</label>
          <input id="b-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Small business loans" />
        </div>
        <div className="field">
          <label htmlFor="b-q">The question on every card</label>
          <input id="b-q" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What do you do with this application?" />
        </div>
      </section>

      <section className="panel" style={{ display: 'grid', gap: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>What they look at</h2>
        <p className="sub" style={{ margin: 0 }}>
          The details that change their mind. For numbers, write how a card should say it, with {'{v}'} where the number goes.
        </p>
        {vars.map((v, i) => (
          <div className="var-row" key={i}>
            <div className="field">
              <label htmlFor={`v-l-${i}`}>Detail</label>
              <input id={`v-l-${i}`} value={v.label} onChange={(e) => setVar(i, { label: e.target.value })} placeholder={v.kind === 'number' ? 'Years in business' : v.kind === 'boolean' ? 'Has collateral' : 'Sector'} />
            </div>
            <div className="field">
              <label htmlFor={`v-k-${i}`}>Kind</label>
              <select id={`v-k-${i}`} value={v.kind} onChange={(e) => setVar(i, { kind: e.target.value as Variable['kind'] })}>
                <option value="number">A number</option>
                <option value="boolean">Yes or no</option>
                <option value="choice">One of a few</option>
              </select>
            </div>
            <div style={{ display: 'grid', gap: '0.5rem', gridTemplateColumns: v.kind === 'number' ? '1fr 1fr 1fr 2fr' : v.kind === 'boolean' ? '1fr 1fr' : '1fr' }}>
              {v.kind === 'number' && (
                <>
                  <div className="field">
                    <label htmlFor={`v-min-${i}`}>From</label>
                    <input id={`v-min-${i}`} inputMode="decimal" value={v.min} onChange={(e) => setVar(i, { min: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor={`v-max-${i}`}>To</label>
                    <input id={`v-max-${i}`} inputMode="decimal" value={v.max} onChange={(e) => setVar(i, { max: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor={`v-u-${i}`}>Unit</label>
                    <input id={`v-u-${i}`} value={v.unit} onChange={(e) => setVar(i, { unit: e.target.value })} placeholder="years" />
                  </div>
                  <div className="field">
                    <label htmlFor={`v-p-${i}`}>On a card</label>
                    <input id={`v-p-${i}`} value={v.a} onChange={(e) => setVar(i, { a: e.target.value })} placeholder="In business for {v} years" />
                  </div>
                </>
              )}
              {v.kind === 'boolean' && (
                <>
                  <div className="field">
                    <label htmlFor={`v-y-${i}`}>When yes, the card says</label>
                    <input id={`v-y-${i}`} value={v.a} onChange={(e) => setVar(i, { a: e.target.value })} placeholder="Offers collateral" />
                  </div>
                  <div className="field">
                    <label htmlFor={`v-n-${i}`}>When no</label>
                    <input id={`v-n-${i}`} value={v.b} onChange={(e) => setVar(i, { b: e.target.value })} placeholder="No collateral" />
                  </div>
                </>
              )}
              {v.kind === 'choice' && (
                <div className="field">
                  <label htmlFor={`v-o-${i}`}>Options, separated by commas</label>
                  <input id={`v-o-${i}`} value={v.options} onChange={(e) => setVar(i, { options: e.target.value })} placeholder="Retail, Manufacturing, Services" />
                </div>
              )}
            </div>
            <button type="button" className="btn btn-quiet btn-small" onClick={() => setVars(vars.filter((_, k) => k !== i))} aria-label={`Remove detail ${i + 1}`} disabled={vars.length <= 1}>
              <Trash2 size={15} aria-hidden />
            </button>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor={`v-imp-${i}`}>How much it matters to them, roughly: {['', 'barely', 'a little', 'some', 'a lot', 'decisive'][v.importance]}</label>
              <input id={`v-imp-${i}`} type="range" min={1} max={5} value={v.importance} onChange={(e) => setVar(i, { importance: Number(e.target.value) })} style={{ padding: 0, accentColor: 'var(--ink)' }} />
            </div>
          </div>
        ))}
        <div>
          <button type="button" className="btn btn-small" onClick={() => setVars([...vars, blankVar()])} disabled={vars.length >= 10}>
            <Plus size={15} aria-hidden /> Add a detail
          </button>
        </div>
      </section>

      <section className="panel" style={{ display: 'grid', gap: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>What they can do</h2>
        {acts.map((a, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: '0.5rem', alignItems: 'end' }}>
            <div className="field">
              <label htmlFor={`a-l-${i}`}>Action</label>
              <input id={`a-l-${i}`} value={a.label} onChange={(e) => setActs(acts.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} placeholder={['Approve', 'Ask for more', 'Decline'][i] ?? 'Another'} />
            </div>
            <div className="field">
              <label htmlFor={`a-h-${i}`}>What it means, for a newcomer</label>
              <input id={`a-h-${i}`} value={a.hint} onChange={(e) => setActs(acts.map((x, k) => (k === i ? { ...x, hint: e.target.value } : x)))} />
            </div>
            <button type="button" className="btn btn-quiet btn-small" onClick={() => setActs(acts.filter((_, k) => k !== i))} disabled={acts.length <= 2} aria-label={`Remove action ${i + 1}`}>
              <Trash2 size={15} aria-hidden />
            </button>
          </div>
        ))}
        <div>
          <button type="button" className="btn btn-small" onClick={() => setActs([...acts, { label: '', hint: '' }])} disabled={acts.length >= 6}>
            <Plus size={15} aria-hidden /> Add an action
          </button>
        </div>
      </section>

      {err && (
        <p role="alert" style={{ color: 'var(--danger)', margin: 0 }}>
          {err}
        </p>
      )}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button className="btn btn-primary">Create the pack</button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
