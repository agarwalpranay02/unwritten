'use client';
import { useEffect, useRef, useState } from 'react';
import * as Comlink from 'comlink';
import { FlaskConical } from 'lucide-react';
import type { BenchmarkResult, Curve } from '@/engine/benchmark';
import { ALL_TEMPLATES } from '@/engine/templates';
import type { BenchApi } from '@/workers/bench.worker';
import { pct } from '../ui';

const ACTIVE = '#8D7FCB';
const RANDOM = '#3BA17B';

export function Lab({ defaultTemplate }: { defaultTemplate?: string }) {
  const [templateId, setTemplateId] = useState(defaultTemplate ?? ALL_TEMPLATES[0].id);
  const [runs, setRuns] = useState(10);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [result, setResult] = useState<BenchmarkResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const worker = useRef<Worker | null>(null);

  useEffect(() => () => worker.current?.terminate(), []);

  async function run() {
    worker.current?.terminate();
    const w = new Worker(new URL('../../workers/bench.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    const api = Comlink.wrap<BenchApi>(w);
    setResult(null);
    setErr(null);
    setProgress([0, runs * 2]);
    try {
      const r = await api.run(templateId, runs, Comlink.proxy((d: number, t: number) => setProgress([d, t])));
      setResult(r);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setProgress(null);
      w.terminate();
    }
  }

  const t = ALL_TEMPLATES.find((x) => x.id === templateId) ?? ALL_TEMPLATES[0];

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <section className="panel" style={{ maxWidth: '58rem' }}>
        <h2>Does choosing questions carefully beat asking at random?</h2>
        <p style={{ color: 'var(--ink-2)', marginTop: 0 }}>
          A simulated mentor answers from hidden written rules, so every answer can be checked. Unwritten interviews them two ways: picking each card with its
          own method, and picking cards at random. After every few cards, both models are scored on every situation the pack can describe. Each run uses a
          different seed; the bands show 95% confidence intervals.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="lab-t">Simulated mentor</label>
            <select id="lab-t" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {ALL_TEMPLATES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.mentorName}: {x.schema.title.toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="lab-r">Runs per method</label>
            <select id="lab-r" value={runs} onChange={(e) => setRuns(Number(e.target.value))}>
              {[4, 10, 16].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btn-primary" onClick={run} disabled={!!progress}>
            <FlaskConical size={16} aria-hidden /> {progress ? `Running ${progress[0]} of ${progress[1]}` : 'Run the benchmark'}
          </button>
        </div>
        {progress && (
          <div className="meter" style={{ marginTop: '1rem' }}>
            <i style={{ width: pct(progress[0] / progress[1]) }} />
          </div>
        )}
        {err && <p role="alert" style={{ color: 'var(--danger)' }}>{err}</p>}
      </section>

      {result && (
        <section className="panel">
          <h2>
            {verdict(result)} <span className="sub">{t.mentorName}, {result.runs} runs each, tested on {result.testSize} situations</span>
          </h2>
          <LearningChart result={result} />
          <details style={{ marginTop: '1rem' }}>
            <summary className="sub" style={{ cursor: 'pointer' }}>Show the numbers</summary>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '0.75rem', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', color: 'var(--ink-3)' }}>
                  <th style={{ padding: 6 }}>Cards answered</th>
                  <th style={{ padding: 6 }}>Unwritten’s questions</th>
                  <th style={{ padding: 6 }}>Random questions</th>
                </tr>
              </thead>
              <tbody className="mono">
                {result.budgets.map((b, i) => (
                  <tr key={b} style={{ borderTop: '1px solid var(--line)' }}>
                    <td style={{ padding: 6 }}>{b}</td>
                    <td style={{ padding: 6 }}>
                      {pct(result.active[i].mean, 1)} ({pct(result.active[i].low)}–{pct(result.active[i].high)})
                    </td>
                    <td style={{ padding: 6 }}>
                      {pct(result.random[i].mean, 1)} ({pct(result.random[i].low)}–{pct(result.random[i].high)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <p className="sub" style={{ marginTop: '1rem' }}>
            This tests the method on simulated mentors whose rules we wrote. Real people are less consistent, which is why Unwritten also looks for answers
            that contradict each other.
          </p>
        </section>
      )}
    </div>
  );
}

function verdict(r: BenchmarkResult): string {
  const diffs = r.budgets.map((_, i) => r.active[i].mean - r.random[i].mean);
  const ahead = diffs.filter((d) => d > 0.005).length;
  const behind = diffs.filter((d) => d < -0.005).length;
  const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const pts = (x: number) => `${Math.abs(Math.round(x * 1000) / 10)} points`;
  if (ahead > behind) return `Unwritten’s questions were ahead at ${ahead} of ${r.budgets.length} checkpoints, by ${pts(avg)} on average.`;
  if (behind > ahead) return `Random questions were ahead at ${behind} of ${r.budgets.length} checkpoints, by ${pts(avg)} on average.`;
  return `No clear difference on this mentor: within ${pts(Math.max(...diffs.map(Math.abs)))} at every checkpoint.`;
}

function LearningChart({ result }: { result: BenchmarkResult }) {
  const W = 720;
  const H = 320;
  const m = { l: 44, r: 96, t: 12, b: 36 };
  const xs = result.budgets;
  const x = (b: number) => m.l + ((b - xs[0]) / (xs[xs.length - 1] - xs[0])) * (W - m.l - m.r);
  const lo = Math.max(0, Math.floor(Math.min(...result.random.map((p) => p.low), ...result.active.map((p) => p.low)) * 10) / 10);
  const y = (v: number) => m.t + (1 - (v - lo) / (1 - lo)) * (H - m.t - m.b);
  const [hover, setHover] = useState<number | null>(null);
  const ticks = Array.from({ length: Math.round((1 - lo) / 0.1) + 1 }, (_, i) => lo + i * 0.1);

  const line = (c: Curve) => c.map((p, i) => `${i ? 'L' : 'M'}${x(p.budget)},${y(p.mean)}`).join(' ');
  const band = (c: Curve) =>
    c.map((p, i) => `${i ? 'L' : 'M'}${x(p.budget)},${y(Math.min(1, p.high))}`).join(' ') +
    ' ' +
    [...c].reverse().map((p) => `L${x(p.budget)},${y(Math.max(lo, p.low))}`).join(' ') +
    ' Z';

  const endLabel = (c: Curve, text: string, color: string, other: Curve) => {
    const last = c[c.length - 1];
    const ol = other[other.length - 1];
    let ty = y(last.mean);
    if (Math.abs(ty - y(ol.mean)) < 16) ty += last.mean >= ol.mean ? -9 : 9;
    return (
      <g>
        <circle cx={x(last.budget)} cy={y(last.mean)} r={4} fill={color} stroke="var(--surface)" strokeWidth={2} />
        <text x={x(last.budget) + 10} y={ty + 4} style={{ fill: 'var(--ink)', fontSize: 12 }}>
          {text}
        </text>
      </g>
    );
  };

  return (
    <div style={{ position: 'relative' }}>
      <div className="legend" style={{ marginBottom: 8 }}>
        <span>
          <i className="swatch" style={{ background: ACTIVE }} /> Unwritten’s questions
        </span>
        <span>
          <i className="swatch" style={{ background: RANDOM }} /> Random questions (dashed)
        </span>
      </div>
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Accuracy against number of cards answered, for Unwritten's questions and random questions"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          xs.forEach((b, i) => {
            if (Math.abs(x(b) - px) < Math.abs(x(xs[best]) - px)) best = i;
          });
          setHover(best);
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeOpacity={0.8} strokeWidth={1} />
            <text x={m.l - 8} y={y(t) + 4} textAnchor="end">
              {Math.round(t * 100)}%
            </text>
          </g>
        ))}
        {xs.map((b) => (
          <text key={b} x={x(b)} y={H - m.b + 18} textAnchor="middle">
            {b}
          </text>
        ))}
        <text x={(m.l + W - m.r) / 2} y={H - 4} textAnchor="middle">
          cards answered
        </text>
        <path d={band(result.random)} fill={RANDOM} fillOpacity={0.12} />
        <path d={band(result.active)} fill={ACTIVE} fillOpacity={0.16} />
        <path d={line(result.random)} stroke={RANDOM} strokeWidth={2} fill="none" strokeDasharray="6 5" strokeLinecap="round" />
        <path d={line(result.active)} stroke={ACTIVE} strokeWidth={2} fill="none" strokeLinecap="round" />
        {endLabel(result.active, 'Unwritten', ACTIVE, result.random)}
        {endLabel(result.random, 'Random', RANDOM, result.active)}
        {hover !== null && (
          <g pointerEvents="none">
            <line x1={x(xs[hover])} x2={x(xs[hover])} y1={m.t} y2={H - m.b} stroke="var(--ink-3)" strokeWidth={1} />
            <circle cx={x(xs[hover])} cy={y(result.active[hover].mean)} r={5} fill={ACTIVE} stroke="var(--surface)" strokeWidth={2} />
            <circle cx={x(xs[hover])} cy={y(result.random[hover].mean)} r={5} fill={RANDOM} stroke="var(--surface)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          role="status"
          style={{
            position: 'absolute',
            top: 36,
            left: `calc(${(x(xs[hover]) / W) * 100}% + 12px)`,
            background: 'var(--surface)',
            border: '1px solid var(--line-strong)',
            boxShadow: 'var(--sh)',
            borderRadius: 8,
            padding: '0.5rem 0.7rem',
            fontSize: '0.8rem',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <div style={{ color: 'var(--ink-3)' }}>After {xs[hover]} cards</div>
          <div>
            <i className="swatch" style={{ background: ACTIVE }} /> Unwritten <span className="mono">{pct(result.active[hover].mean, 1)}</span>
          </div>
          <div>
            <i className="swatch" style={{ background: RANDOM }} /> Random <span className="mono">{pct(result.random[hover].mean, 1)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
