import Link from 'next/link';
import { BookOpen, ChefHat, GitCompare, GraduationCap, Grid3x3, Headset, Landmark, PenLine, Smartphone, Store, Truck, Wrench } from 'lucide-react';
import { Wordmark } from '@/components/Logo';
import { HighlightHero } from '@/components/HighlightHero';
import { ALL_TEMPLATES, TEMPLATES } from '@/engine/templates';
import { fitModel } from '@/engine/model';
import { extractRules, describeRule } from '@/engine/rules';
import { judgmentMap } from '@/engine/insight';
import { cardLines } from '@/engine/describe';
import { fullGrid } from '@/engine/scenario';
import { predict } from '@/engine/model';
import { buildQuiz, scoreSuccessor } from '@/engine/successor';
import { templateById } from '@/engine/templates';
import type { Answer } from '@/engine/types';
import DEMO from '@/data/demo-packs.json';
import RESULTS from '@/data/results.json';
import { hashString } from '@/engine/rng';

const REPO = 'https://github.com/agarwalpranay02/unwritten';
// Same values as the studio's action colours (validated for colour-blind separation on paper).
const TONE = ['#8D7FCB', '#3BA17B', '#B28400', '#668BD1', '#CD6C5D', '#A179BE'];
const PASTEL = ['#DCD5F7', '#C9EEDB', '#F6DC84', '#CBD8F7', '#F5C4BB', '#E6D3F3'];

/** Runs at build time: every number and preview on this page comes from the real engine. */
function build() {
  const t = TEMPLATES[0];
  // One source of truth for the benchmark: src/data/results.json (scripts/results.test.ts), also used by the README.
  type Point = { budget: number; mean: number };
  type Res = { testSize: number; runs: number; active: Point[]; random: Point[] };
  const res = RESULTS as Record<string, Res>;
  const at = (r: Res, k: 'active' | 'random', b: number) => r[k].find((p) => p.budget === b)!.mean;
  const all = ALL_TEMPLATES.filter((x) => res[x.id]).map((x) => ({ t: x, r: res[x.id] }));
  // Asha's demo pack: the same answers a first-time visitor finds in the studio.
  const answers = (DEMO as { answers: Answer[] }[])[0].answers;
  const model = fitModel(t.schema, answers);
  const rules = extractRules(t.schema, model.explainer, answers);
  const map = judgmentMap(t.schema, model, t.schema.baseline, 'unsold', 'expiry', 14);
  const tone = (a: string) => t.schema.actions.find((x) => x.key === a)?.tone ?? 0;
  // The Asha and Ravi story, computed from the same engine the studio runs.
  const ravi = templateById('shop-slow-stock-ravi')!;
  // The same demo packs the studio opens on, so the numbers here match what a visitor sees there.
  const ashaA = (DEMO as { answers: Answer[] }[])[0].answers;
  const raviA = (DEMO as { answers: Answer[] }[])[1].answers;
  const mA = fitModel(t.schema, ashaA);
  const mR = fitModel(t.schema, raviA);
  const grid = fullGrid(t.schema)!;
  const trueToAsha = grid.filter((g) => predict(mA, g).action === t.truth(g)).length / grid.length;
  const agree = grid.filter((g) => predict(mA, g).action === predict(mR, g).action).length / grid.length;
  const quiz = buildQuiz(t.schema, ashaA, 12, hashString(t.id)); // the same twelve cards the studio's first test shows
  const test = scoreSuccessor(t.schema, quiz, quiz.map((q) => ravi.truth(q.scenario)));
  const story = { rules: extractRules(t.schema, mA.explainer, ashaA).length, trueToAsha, agree, test, nA: ashaA.length, nR: raviA.length };
  return { t, all, at, rules, map, tone, answers, story };
}

export default function Home() {
  const { t, all, at, rules, map, tone, answers, story } = build();
  const pack0Name = t.mentorName;
  const avg = (k: 'active' | 'random') => all.reduce((s, x) => s + at(x.r, k, 30), 0) / all.length;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const top = rules[0];
  const topText = describeRule(t.schema, top);
  const sampleCard = cardLines(t.schema, answers[3].scenario).slice(0, 4);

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
        <div className="hero-grid">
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
        <div className="hero-stack" aria-hidden>
          <div className="float-card" style={{ top: '1.5rem', left: '8%', width: '23rem', transform: 'rotate(-2.5deg)' }}>
            <div className="sub" style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px dashed var(--line-strong)' }}>
              <span>Card 12 for {t.mentorName}</span>
              <span>Shop owner</span>
            </div>
            <div className="casual" style={{ fontSize: '1.12rem', lineHeight: 1.45, margin: '10px 0 12px' }}>
              {cardLines(t.schema, answers[11].scenario).map((l, i) => (
                <div key={l.key}>
                  <span className={i === 0 ? 'hl' : undefined}>{l.text}</span>
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {t.schema.actions.map((a) => (
                <span key={a.key} className="chip" style={{ background: PASTEL[a.tone], justifyContent: 'center', padding: '0.35rem' }}>
                  {a.label}
                </span>
              ))}
            </div>
          </div>
          <div className="float-card" style={{ top: '19.5rem', left: '30%', width: '21rem', transform: 'rotate(2deg)' }}>
            <span className="badge" style={{ ['--tint' as string]: PASTEL[tone(top.action)] }}>{top.id}</span>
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
          <div className="float-card" style={{ top: '6rem', right: 0, width: '11.5rem', padding: '0.8rem', transform: 'rotate(4deg)' }}>
            <div className="sub" style={{ marginBottom: 6 }}>Judgment map</div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${map.xs.length}, 1fr)`, gap: 1.5 }}>
              {[...map.ys].reverse().flatMap((y) =>
                map.xs.map((x) => {
                  const c = map.cells.find((k) => k.x === x && k.y === y)!;
                  return <i key={`${x}-${y}`} style={{ aspectRatio: '1', borderRadius: 1.5, background: TONE[tone(c.action)], opacity: 0.4 + 0.6 * c.agreement }} />;
                }),
              )}
            </div>
          </div>
          <div className="pill" style={{ bottom: '2.5rem', right: '6%', transform: 'rotate(-1.5deg)', boxShadow: 'var(--sh)' }}>
            <i aria-hidden style={{ background: 'var(--success)' }} /> {story.rules} rules found in {story.nA} of {pack0Name}’s cards
          </div>
        </div>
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
            <p>One expert, one decision, a few dozen cards. Everything you need to keep what they know, and pass it on.</p>
          </div>
          <div className="big-stat">
            <b>$0</b>
            <span>to run, on the AWS Amplify free plan</span>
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
              <div style={{ fontSize: '4.2rem', fontWeight: 880, letterSpacing: '-0.05em', lineHeight: 1 }}>{pct(story.test.agreement.p)}</div>
              <div className="sub">
                Ravi matched Asha on {story.test.agree} of {story.test.n} cards, 95% interval {pct(story.test.agreement.low)} to {pct(story.test.agreement.high)}
              </div>
              <div className="sub" style={{ marginTop: 4 }}>Cohen’s kappa {story.test.kappa.toFixed(2)}</div>
            </div>
          </Feature>

          <Feature href="/studio/#teach" kind="Remote interview" icon={<Smartphone size={18} />} tint={PASTEL[3]} bg="#EAF0FB" title="On their phone" body="Send a link. The expert answers on their own phone, with no account, and the answers stream into your studio.">
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <div style={{ width: 118, height: 210, borderRadius: 22, background: '#26231F', padding: 7, boxShadow: 'var(--sh-lg)' }}>
                <div style={{ background: 'var(--surface)', borderRadius: 16, height: '100%', padding: '10px 8px', display: 'grid', gap: 5, alignContent: 'start' }}>
                  <div className="casual" style={{ fontSize: '0.62rem', lineHeight: 1.3 }}>{sampleCard.slice(0, 3).map((l) => <div key={l.key}>{l.text}</div>)}</div>
                  {t.schema.actions.map((a) => (
                    <span key={a.key} style={{ fontSize: '0.55rem', fontWeight: 700, border: '1px solid var(--line-strong)', borderRadius: 5, padding: '3px 5px', background: PASTEL[a.tone] }}>
                      {a.label}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mini-card" style={{ fontSize: '0.8rem', maxWidth: '9.5rem' }}>
                <span className="pill" style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }}>
                  <i aria-hidden style={{ background: 'var(--success)' }} /> Listening
                </span>
                <div style={{ marginTop: 8 }}>3 new answers from {t.mentorName}’s phone</div>
              </div>
            </div>
          </Feature>

          <Feature href="/studio/#compare" kind="Compare" icon={<GitCompare size={18} />} tint={PASTEL[5]} bg="#F3ECF8" title="Compare two experts" body="Two people, the same decision. See how often they agree, and exactly where they don’t.">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 2, width: 'min(100%, 12rem)' }} aria-hidden>
              {Array.from({ length: 100 }, (_, i) => {
                const x = i % 10, y = Math.floor(i / 10);
                const a = x < 3 ? 0 : y > 7 ? 3 : 2;
                const b2 = x < 2 ? 0 : y > 7 ? 3 : 1;
                return <i key={i} style={{ aspectRatio: '1', borderRadius: 2, background: a === b2 ? TONE[a] + '88' : `linear-gradient(135deg, ${TONE[a]} 50%, ${TONE[b2]} 50%)`, outline: a === b2 ? undefined : '1px solid #26231F', outlineOffset: -1 }} />;
              })}
            </div>
          </Feature>
        </div>
      </section>

      <section className="section" aria-labelledby="story" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[2] }}>
            2
          </span>
          A story you’ll recognise
        </div>
        <h2 id="story">Asha is handing her shop to Ravi.</h2>
        <p style={{ marginBottom: '2rem' }}>
          Twenty-two years of judgment, one month to hand it over. Here is what Unwritten finds, computed by the engine from simulated Asha and Ravi when
          this page was built.
        </p>
        <div className="story">
          <div>
            <span className="num">{story.rules} rules</span>
            <h3>from {story.nA} of Asha’s cards</h3>
            <p>
              A few minutes of tapping. The rulebook matches her hidden rules on <b>{pct(story.trueToAsha)}</b> of all 864 situations her shop can face.
            </p>
          </div>
          <div style={{ background: 'var(--p4)' }}>
            <span className="num">{pct(story.agree)}</span>
            <h3>is how often Ravi would decide the same</h3>
            <p>He learned at the counter. After {story.nR} of his cards, Unwritten shows exactly where they split: she sends slow stock back to the supplier, he discounts it.</p>
          </div>
          <div>
            <span className="num">{story.test.agree} of {story.test.n}</span>
            <h3>on Asha’s successor test</h3>
            <p>
              Cohen’s kappa {story.test.kappa.toFixed(2)}, and coaching on the {story.test.coaching.length} rules he missed, so the next month is spent on
              the right conversations.
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="uses" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[1] }}>
            3
          </span>
          Where it fits
        </div>
        <h2 id="uses">Any call someone makes every day, and does well.</h2>
        <p style={{ marginBottom: '2rem' }}>Describe the decision in five minutes: the details your expert looks at, and what they can do.</p>
        <div className="uses">
          {[
            [Store, 'Retail', 'What do you do with slow stock?', 'Days unsold, expiry, festival coming, supplier returns', PASTEL[2]],
            [Headset, 'Customer support', 'Refund, replace or escalate?', 'Order value, issue, customer history, photo proof', PASTEL[0]],
            [ChefHat, 'Restaurant kitchen', 'How much do you prep tonight?', 'Covers booked, day, weather, events nearby, staff', PASTEL[4]],
            [Landmark, 'Small-business lending', 'Approve, ask for more, or decline?', 'Years trading, collateral, sector, repayment history', PASTEL[3]],
            [Wrench, 'Maintenance', 'Repair it now, or schedule a replacement?', 'Age, failure count, part cost, downtime', PASTEL[1]],
            [Truck, 'Dispatch', 'Which order ships first?', 'Promised date, customer tier, stock, distance', PASTEL[5]],
          ].map(([Icon, area, q, d, tint]) => {
            const I = Icon as typeof Store;
            return (
              <div key={area as string} className="use" style={{ ['--tint' as string]: tint as string }}>
                <b>
                  <I size={18} aria-hidden /> {area as string}
                </b>
                <span className="q">{q as string}</span>
                <span className="d">{d as string}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="how" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[1] }}>
            4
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
            5
          </span>
          The evidence
        </div>
        <div className="section-head" style={{ marginBottom: '1.5rem' }}>
          <div>
            <h2 id="proof">Checked against the truth.</h2>
            <p>
              We wrote hidden rules for four simulated experts, let Unwritten interview each of them, and scored what it learned against those rules on every
              situation. The same interview with random cards is the baseline.
            </p>
          </div>
        </div>
        <div className="panel" style={{ overflowX: 'auto' }}>
          <table className="mono" style={{ borderCollapse: 'collapse', fontSize: '0.95rem', width: '100%', minWidth: '34rem' }}>
            <thead>
              <tr style={{ color: 'var(--ink-3)', textAlign: 'right' }}>
                <th style={{ textAlign: 'left', padding: '6px 16px 6px 0', fontWeight: 500 }}>Simulated expert</th>
                <th style={{ padding: '6px 0 6px 18px', fontWeight: 500 }}>Unwritten, 20 cards</th>
                <th style={{ padding: '6px 0 6px 18px', fontWeight: 500 }}>Random, 20</th>
                <th style={{ padding: '6px 0 6px 18px', fontWeight: 500 }}>Unwritten, 30 cards</th>
                <th style={{ padding: '6px 0 6px 18px', fontWeight: 500 }}>Random, 30</th>
              </tr>
            </thead>
            <tbody>
              {all.map(({ t: x, r }) => (
                <tr key={x.id} style={{ textAlign: 'right', borderTop: '1px solid var(--line)' }}>
                  <td style={{ textAlign: 'left', padding: '10px 16px 10px 0', fontVariationSettings: 'var(--linear)' }}>
                    {x.mentorName}, {x.schema.title.toLowerCase()} <span className="sub">({r.testSize} situations)</span>
                  </td>
                  <td style={{ padding: '10px 0 10px 18px', fontWeight: 600 }}>{pct(at(r, 'active', 20))}</td>
                  <td style={{ padding: '10px 0 10px 18px', color: 'var(--ink-2)' }}>{pct(at(r, 'random', 20))}</td>
                  <td style={{ padding: '10px 0 10px 18px', fontWeight: 600 }}>{pct(at(r, 'active', 30))}</td>
                  <td style={{ padding: '10px 0 10px 18px', color: 'var(--ink-2)' }}>{pct(at(r, 'random', 30))}</td>
                </tr>
              ))}
              <tr style={{ textAlign: 'right', borderTop: '1.5px solid var(--ink)' }}>
                <td style={{ textAlign: 'left', padding: '10px 16px 10px 0', fontVariationSettings: 'var(--linear)', fontWeight: 700 }}>Average</td>
                <td colSpan={2} />
                <td style={{ padding: '10px 0 10px 18px', fontWeight: 700 }}>{pct(avg('active'))}</td>
                <td style={{ padding: '10px 0 10px 18px', color: 'var(--ink-2)' }}>{pct(avg('random'))}</td>
              </tr>
            </tbody>
          </table>
          <p className="sub" style={{ margin: '1rem 0 0' }}>
            Share of every situation each decision can face where the learned model matches the expert’s hidden rules, averaged over {all[0].r.runs} runs per
            method, computed by the engine (scripts/results.test.ts in the repository). Unwritten’s choice of cards helps most on decisions with more situations than anyone could ask about;
            on Marco’s kitchen, with only {all.find((x) => x.t.id === 'kitchen-prep')?.r.testSize} situations, random cards do as well. The Lab re-runs this exact
            benchmark in your browser and shows every curve with confidence intervals.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="private" style={{ paddingTop: 0 }}>
        <div className="kicker">
          <span className="badge" style={{ ['--tint' as string]: PASTEL[3] }}>
            6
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
            7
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

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="cta-band">
          <h2>Someone at your work knows things nobody wrote down.</h2>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Link className="btn btn-yellow" href="/studio/#packs">
              Capture their judgment
            </Link>
            <Link className="btn" href="/studio/#teach" style={{ background: 'transparent', color: 'var(--paper)', borderColor: 'rgba(246,243,236,.35)' }}>
              Try the demo
            </Link>
          </div>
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
