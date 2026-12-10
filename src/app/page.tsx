import Link from 'next/link';
import { BookOpen, FlaskConical, GraduationCap, Grid3x3, PenLine, Shuffle } from 'lucide-react';
import { Wordmark } from '@/components/Logo';
import { HighlightHero } from '@/components/HighlightHero';
import { TEMPLATES } from '@/engine/templates';
import { runBenchmark, simulate } from '@/engine/benchmark';
import { fitModel } from '@/engine/model';
import { extractRules, describeRule } from '@/engine/rules';
import { judgmentMap } from '@/engine/insight';
import { cardLines } from '@/engine/describe';
import { wilson } from '@/engine/stats';

const REPO = 'https://github.com/agarwalpranay02/unwritten';
// Same values as the studio's action colours (validated for colour-blind separation on paper).
const TONE = ['#8D7FCB', '#3BA17B', '#B28400', '#668BD1', '#CD6C5D', '#A179BE'];
const PASTEL = ['#DCD5F7', '#C9EEDB', '#F6DC84', '#CBD8F7', '#F5C4BB', '#E6D3F3'];

/** Runs at build time: every number and preview on this page comes from the real engine. */
function build() {
  const t = TEMPLATES[0];
  const bench = runBenchmark(t.schema, t.truth, { runs: 8, budgets: [10, 20, 30, 40], seed: 2027 });
  const answers = simulate(t.schema, t.truth, 'active', 40, 4);
  const model = fitModel(t.schema, answers);
  const rules = extractRules(t.schema, model.explainer, answers);
  const map = judgmentMap(t.schema, model, t.schema.baseline, 'unsold', 'expiry', 14);
  const tone = (a: string) => t.schema.actions.find((x) => x.key === a)?.tone ?? 0;
  return { t, bench, rules, map, tone, answers };
}

export default function Home() {
  const { t, bench, rules, map, tone, answers } = build();
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const top = rules[0];
  const topText = describeRule(t.schema, top);
  const sampleCard = cardLines(t.schema, answers[3].scenario).slice(0, 4);
  const score = wilson(10, 12);

  return (
    <div className="landing">
      <header className="topbar">
        <Link href="/" style={{ textDecoration: 'none' }} aria-label="Unwritten home">
          <Wordmark size={32} />
        </Link>
        <nav>
          <span className="pill hide-sm" title="The engine runs in your browser. Answers stay on your device.">
            <i aria-hidden /> Runs in your browser
          </span>
          <Link className="btn btn-quiet hide-sm" href="/method/">
            How it works
          </Link>
          <a className="btn btn-quiet hide-sm" href={REPO}>
            Source
          </a>
          <Link className="btn btn-primary btn-small" href="/studio/">
            Open the studio
          </Link>
        </nav>
      </header>

      <HighlightHero>
        <div className="hero-copy">
          <div className="kicker">
            <span className="badge">✎</span> For the day your most experienced person leaves
          </div>
          <h1>
            Every expert runs on rules <span className="written hl">nobody wrote down.</span>
          </h1>
          <p className="lede">
            Unwritten asks your most experienced person a few dozen quick questions, works out how they decide, and hands you their rulebook. Then it tests
            whether the next person decides the same way.
          </p>
          <div className="cta">
            <Link className="btn btn-primary" href="/studio/#teach">
              Try it with {t.mentorName}’s shop
            </Link>
            <Link className="btn btn-yellow" href="/studio/#packs">
              Capture your own expert
            </Link>
          </div>
          <p className="hint">Move your pointer across the page. The rules were there all along.</p>
        </div>
      </HighlightHero>

      <section className="section" aria-labelledby="tools">
        <div className="section-head">
          <div>
            <div className="kicker">
              <span className="badge" style={{ ['--tint' as string]: PASTEL[0] }}>
                1
              </span>
              The studio
            </div>
            <h2 id="tools">Everything you need to keep their judgment.</h2>
            <p>One expert, one decision, a few dozen cards. Six views of what they know.</p>
          </div>
          <div className="big-stat">
            <b>6</b>
            <span>views, all in your browser</span>
          </div>
        </div>

        <div className="features">
          <Feature href="/studio/#teach" kind="Teach" icon={<PenLine size={18} />} tint={PASTEL[2]} bg="#FBF3D9" title="Answer cards" body="Each card is a situation from their work. They tap what they would do, about five seconds a card.">
            <div className="mini-card" style={{ width: 'min(100%, 17rem)', boxShadow: 'var(--sh-lg)' }}>
              <div className="sub" style={{ marginBottom: 6 }}>Card 4 for {t.mentorName}</div>
              {sampleCard.map((l, i) => (
                <div key={l.key} className="casual" style={{ fontSize: '0.98rem' }}>
                  <span className={i === 1 ? 'hl' : undefined}>{l.text}</span>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                {t.schema.actions.slice(0, 3).map((a) => (
                  <span key={a.key} className="chip" style={{ background: PASTEL[a.tone], fontSize: '0.75rem' }}>
                    {a.label}
                  </span>
                ))}
              </div>
            </div>
          </Feature>

          <Feature href="/studio/#map" kind="Map" icon={<Grid3x3 size={18} />} tint={PASTEL[1]} bg="#E9F6EE" title="Judgment map" body="What they would do across two details at once, and the smallest change that flips each call.">
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${map.xs.length}, 1fr)`, gap: 2, width: 'min(100%, 13rem)' }} aria-hidden>
              {[...map.ys].reverse().flatMap((y) =>
                map.xs.map((x) => {
                  const c = map.cells.find((k) => k.x === x && k.y === y)!;
                  return <i key={`${x}-${y}`} style={{ aspectRatio: '1', borderRadius: 2, background: TONE[tone(c.action)], opacity: 0.35 + 0.65 * c.agreement }} />;
                }),
              )}
            </div>
          </Feature>

          <Feature href="/studio/#rules" kind="Rulebook" icon={<BookOpen size={18} />} tint={PASTEL[0]} bg="#EFEBFA" title="Rulebook" body="Answers condensed into plain rules a newcomer can read, each with the answers that back it.">
            <div className="mini-card" style={{ width: 'min(100%, 18rem)', boxShadow: 'var(--sh-lg)' }}>
              <span className="badge" style={{ ['--tint' as string]: PASTEL[tone(top.action)] }}>
                {top.id}
              </span>
              <div className="rule" style={{ fontSize: '1rem', marginTop: 8 }}>
                <span className="when">{topText.when.length ? 'When ' : 'Otherwise, '}</span>
                <span className="cond">{topText.when.join(', and ')}</span>
                <br />
                <span className="then">
                  <i className="swatch" style={{ background: TONE[tone(top.action)], marginRight: 7 }} />
                  {topText.then}.
                </span>
              </div>
            </div>
          </Feature>

          <Feature href="/studio/#test" kind="Successor test" icon={<GraduationCap size={18} />} tint={PASTEL[4]} bg="#FBEAE6" title="Successor test" body="Twelve cards for whoever takes over, scored with a confidence interval and coaching per rule.">
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '4.2rem', fontWeight: 880, letterSpacing: '-0.05em', lineHeight: 1 }}>{pct(score.p)}</div>
              <div className="sub">
                matched on 10 of 12 cards, 95% interval {pct(score.low)} to {pct(score.high)}
              </div>
              <div className="sub" style={{ marginTop: 4 }}>Example report</div>
            </div>
          </Feature>

          <Feature href="/studio/#teach" kind="Contradictions" icon={<Shuffle size={18} />} tint={PASTEL[3]} bg="#EAF0FB" title="Contradiction check" body="Nearly the same situation, two different calls? Unwritten asks which one is right, or what detail made the difference.">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, width: 'min(100%, 19rem)' }}>
              {[
                { u: 'Unsold for 90 days', a: 'hold' },
                { u: 'Unsold for 95 days', a: 'return' },
              ].map((c, i) => (
                <div key={i} className="mini-card" style={{ padding: '0.6rem 0.7rem' }}>
                  <div className="casual" style={{ fontSize: '0.9rem' }}>
                    <span className={i === 1 ? 'hl' : undefined}>{c.u}</span>
                  </div>
                  <div className="casual sub">Expires in 120 days</div>
                  <span className="chip" style={{ marginTop: 6, fontSize: '0.72rem', background: PASTEL[tone(c.a)] }}>
                    {t.schema.actions.find((x) => x.key === c.a)?.label}
                  </span>
                </div>
              ))}
            </div>
          </Feature>

          <Feature href="/studio/#lab" kind="Lab" icon={<FlaskConical size={18} />} tint={PASTEL[5]} bg="#F3ECF8" title="Lab" body="Check the method itself: Unwritten’s questions against random ones, on simulated experts whose rules are known.">
            <MiniChart active={bench.active.map((p) => p.mean)} random={bench.random.map((p) => p.mean)} />
          </Feature>
        </div>
      </section>

      <section className="section" aria-labelledby="how" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[1] }}>
            2
          </span>
          How it works
        </div>
        <h2 id="how">Twenty minutes with them. Their judgment, kept.</h2>
        <p style={{ marginBottom: '2rem' }}>
          Ask an expert how they decide and you get the official policy. Show them a situation and ask what they would do, and you get the real answer.
        </p>
        <ol className="steps">
          <li>
            <h3>They answer cards</h3>
            <p>Each card is a situation from their work. No forms, no interviews.</p>
          </li>
          <li>
            <h3>Unwritten picks the next card</h3>
            <p>A committee of 21 small models votes on every possible situation. The next card is where they disagree most.</p>
          </li>
          <li>
            <h3>The rules write themselves</h3>
            <p>Answers become a plain-language rulebook and a map of the decision.</p>
          </li>
          <li>
            <h3>The successor takes a test</h3>
            <p>They get a score, a confidence interval, and coaching on the rules they missed.</p>
          </li>
        </ol>
      </section>

      <section className="section" aria-labelledby="proof" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[4] }}>
            3
          </span>
          The evidence
        </div>
        <div className="section-head" style={{ marginBottom: '1.5rem' }}>
          <div>
            <h2 id="proof">Checked against the truth.</h2>
            <p>
              We gave a simulated shopkeeper, {t.mentorName}, hidden rules, let Unwritten interview her, and scored its model on all {bench.testSize}{' '}
              situations her shop can face. The same interview with random cards is the baseline.
            </p>
          </div>
        </div>
        <div className="panel" style={{ overflowX: 'auto' }}>
          <table className="mono" style={{ borderCollapse: 'collapse', fontSize: '0.95rem', width: '100%', minWidth: '28rem' }}>
            <thead>
              <tr style={{ color: 'var(--ink-3)', textAlign: 'right' }}>
                <th style={{ textAlign: 'left', padding: '6px 16px 6px 0', fontWeight: 500 }}>Cards answered</th>
                {bench.budgets.map((b) => (
                  <th key={b} style={{ padding: '6px 0 6px 18px', fontWeight: 500 }}>
                    {b}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{ textAlign: 'right', borderTop: '1px solid var(--line)' }}>
                <td style={{ textAlign: 'left', padding: '10px 16px 10px 0' }}>
                  <i className="swatch" style={{ background: TONE[0], marginRight: 8 }} />
                  Unwritten’s cards
                </td>
                {bench.active.map((p) => (
                  <td key={p.budget} style={{ padding: '10px 0 10px 18px', fontWeight: 600 }}>
                    {pct(p.mean)}
                  </td>
                ))}
              </tr>
              <tr style={{ textAlign: 'right', borderTop: '1px solid var(--line)', color: 'var(--ink-2)' }}>
                <td style={{ textAlign: 'left', padding: '10px 16px 10px 0' }}>
                  <i className="swatch" style={{ background: TONE[1], marginRight: 8 }} />
                  Random cards
                </td>
                {bench.random.map((p) => (
                  <td key={p.budget} style={{ padding: '10px 0 10px 18px' }}>
                    {pct(p.mean)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="sub" style={{ margin: '1rem 0 0' }}>
            Computed by the engine when this page was built: {bench.runs} runs per method. Run it yourself, with confidence intervals and two more simulated
            experts, in the Lab.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="private" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[3] }}>
            4
          </span>
          Privacy
        </div>
        <h2 id="private">Their judgment stays theirs.</h2>
        <div className="points" style={{ marginTop: '2rem' }}>
          {[
            ['No uploads', 'Answers are stored in your own browser. Nothing leaves it unless you share a read-only link.'],
            ['No account to start', 'Open the studio and begin. An account is only needed to share a link.'],
            ['No AI service', 'The learning is plain code running on your device. No answers are sent to a model in the cloud.'],
            ['Works offline', 'Once the page has loaded, teaching, the map, the rulebook and the test all work without a connection.'],
          ].map(([h, p], i) => (
            <div key={h}>
              <span className="badge" style={{ ['--tint' as string]: PASTEL[i] }}>
                ✓
              </span>
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="faq" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[5] }}>
            5
          </span>
          Questions
        </div>
        <h2 id="faq">Before you start</h2>
        <div className="faq" style={{ marginTop: '2rem' }}>
          {[
            ['Who is it for?', 'Anyone about to lose someone’s judgment: a shop owner handing over to family, a team lead training new hires, a clinic, a kitchen, a support desk. If a decision happens often and depends on a handful of details, it fits.'],
            ['How many cards does it take?', 'Usually 30 to 40 for a decision with five or six details, about five minutes of tapping. The studio shows how sure the engine is as you go, so you can stop when it stops learning.'],
            ['Does it cost anything?', 'No. It is free and open source under the MIT licence, and the learning runs on your own device, so there is no AI bill behind it.'],
            ['Is this an AI that copies the expert?', 'No. It is a small, transparent model (decision trees) whose every rule shows the answers behind it. It helps you write the rules down and check them with the expert; it doesn’t replace the conversation.'],
            ['What are the starter packs?', 'Asha’s shop, Daniel’s support desk and Marco’s kitchen are simulated experts: their answers come from rules we wrote, so you can watch Unwritten find them and check its work.'],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <div style={{ marginTop: '2.5rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link className="btn btn-primary" href="/studio/">
            Open the studio
          </Link>
          <Link className="btn" href="/method/">
            Read how it works
          </Link>
        </div>
      </section>

      <footer className="footer">
        <span>Unwritten, made by Pranay Agarwal. Open source under the MIT licence.</span>
        <span style={{ display: 'flex', gap: '1.25rem' }}>
          <Link href="/method/">How it works</Link>
          <a href={REPO}>Source on GitHub</a>
        </span>
      </footer>
    </div>
  );
}

function Feature({
  href,
  kind,
  icon,
  tint,
  bg,
  title,
  body,
  children,
}: {
  href: string;
  kind: string;
  icon: React.ReactNode;
  tint: string;
  bg: string;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <Link className="feature" href={href}>
      <div className="feature-top">
        <span>{kind}</span>
        <span>Live preview</span>
      </div>
      <div className="feature-preview hatch" style={{ ['--tint-bg' as string]: bg }}>
        {children}
      </div>
      <div className="feature-body">
        <h3>
          <span className="ico" style={{ ['--tint' as string]: tint }} aria-hidden>
            {icon}
          </span>
          {title}
        </h3>
        <p>{body}</p>
        <span className="open">Open</span>
      </div>
    </Link>
  );
}

function MiniChart({ active, random }: { active: number[]; random: number[] }) {
  const W = 260;
  const H = 150;
  const lo = Math.min(...active, ...random) - 0.05;
  const x = (i: number) => 10 + (i / (active.length - 1)) * (W - 20);
  const y = (v: number) => 10 + (1 - (v - lo) / (1 - lo)) * (H - 20);
  const path = (s: number[]) => s.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  return (
    <div className="mini-card" style={{ width: 'min(100%, 17rem)' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={10} x2={W - 10} y1={10 + f * (H - 20)} y2={10 + f * (H - 20)} stroke="rgba(38,35,31,0.1)" />
        ))}
        <path d={path(random)} stroke={TONE[1]} strokeWidth={2} fill="none" strokeDasharray="5 4" strokeLinecap="round" />
        <path d={path(active)} stroke={TONE[0]} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      </svg>
      <div className="legend" style={{ fontSize: '0.75rem' }}>
        <span>
          <i className="swatch" style={{ background: TONE[0] }} /> Unwritten
        </span>
        <span>
          <i className="swatch" style={{ background: TONE[1] }} /> Random
        </span>
      </div>
    </div>
  );
}
