import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/Logo';
import { MODEL_DEFAULTS } from '@/engine/model';
import { QUERY_WEIGHTS } from '@/engine/query';

export const metadata: Metadata = { title: 'How Unwritten works' };

export default function Method() {
  return (
    <div>
      <header className="topbar">
        <Link href="/" style={{ textDecoration: 'none' }} aria-label="Unwritten home">
          <Wordmark size={30} />
        </Link>
        <nav>
          <Link className="btn" href="/studio/">
            Open the studio
          </Link>
        </nav>
      </header>
      <main className="section prose">
        <h1 style={{ fontSize: 'var(--step-3)', lineHeight: 1.1, letterSpacing: '-0.02em', margin: 0 }}>How Unwritten works</h1>
        <p>
          Experts rarely know their own rules well enough to write them down. Ask “how do you decide?” and you get the official policy. Show them a specific
          situation and ask “what would you do?” and you get the real answer. Unwritten is built on that difference.
        </p>

        <h2>A pack describes one decision</h2>
        <p>
          A pack lists the details the expert looks at (numbers, yes-or-no facts, or one of a few options) and the things they can do. Every card is one
          combination of those details. Nothing about the expert or the business leaves the browser unless you share it.
        </p>

        <h2>The model: a committee of small trees</h2>
        <p>
          After every answer, Unwritten fits {MODEL_DEFAULTS.committeeSize} small decision trees, each on a resampled copy of the answers and a random{' '}
          70% of the details. Their thresholds are drawn at random inside each gap between answered values, so where no card has been asked yet, the trees
          disagree. One more tree is fitted on all answers at once and kept shallow (depth {MODEL_DEFAULTS.explainerDepth}): its leaves become the rulebook.
          All of it is plain TypeScript running in your browser. There is no AI service behind it.
        </p>

        <h2>Choosing the next card</h2>
        <p>The first card is a typical situation. After that, each card is chosen from several hundred candidates by scoring:</p>
        <ul>
          <li>
            <b>Disagreement</b> (weight {QUERY_WEIGHTS.disagreement}): how evenly the committee’s votes split on that situation.
          </li>
          <li>
            <b>Novelty</b> (weight {QUERY_WEIGHTS.novelty}): how far it is from every card already answered.
          </li>
          <li>
            <b>Typicality</b>: the score is multiplied by how much the situation resembles other situations, so the engine doesn’t waste questions on odd
            corner cases.
          </li>
        </ul>
        <p>
          Every {QUERY_WEIGHTS.exploreEvery}rd card is simply the least explored situation in a fresh sample, so the engine never polishes one corner forever.
          When two answered cards differ in one number and got different answers, Unwritten asks the midpoint, at most a quarter of the time, to find where the
          decision flips. Candidates include one-change variants of recent cards, so many questions read as “same as before, but this one thing changed”, which
          is how experts explain themselves best.
        </p>

        <h2>Contradictions</h2>
        <p>
          When the same situation, or one that differs by a small amount in a number, gets two different answers, Unwritten asks which one is right. Often
          neither is wrong: a detail that isn’t on the card made the difference. That is worth knowing too.
        </p>

        <h2>The successor test</h2>
        <p>
          About 60% of the test is one everyday card per rule; the rest are edge cards, where a single change would flip the call. The score is the share of
          cards matched, with a 95% Wilson confidence interval, plus Cohen’s kappa, which discounts agreement that would happen by chance. Misses are grouped
          by rule, so the coaching says which rule to go over, not just which cards were wrong.
        </p>

        <h2>Checking the method honestly</h2>
        <p>
          The Lab interviews simulated experts whose hidden rules we wrote, once with Unwritten’s card choice and once at random, over many seeds, and scores
          both on every situation the pack can describe. Averaged over four simulated experts, a model built from 30 of Unwritten’s cards matches the hidden rules
          on 82.9% of situations, against 78.2% for 30 random cards. The gain is largest on the decision with the most situations (Daniel’s refunds, about 10
          points) and disappears on the smallest (Marco’s kitchen, 120 situations), where random cards already cover the space. The Lab shows every curve
          with confidence intervals. An earlier version spent its first ten cards changing one detail at a time and lost to random; the benchmark is why
          that changed.
        </p>
        <p>
          Real people are less consistent than simulated ones, and three to six details is a small slice of a real job. Unwritten is a way to start the
          conversation with an expert, not a replacement for it.
        </p>
        <p style={{ marginTop: '3rem' }}>
          <Link className="btn btn-primary" href="/studio/">
            Try it
          </Link>
        </p>
      </main>
    </div>
  );
}
