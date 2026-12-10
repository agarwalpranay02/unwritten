<p align="center">
  <img src="public/icon.svg" width="76" alt="" />
</p>

<h1 align="center">Unwritten</h1>

<p align="center">
  <b>Every expert runs on rules nobody wrote down.</b><br />
  Capture an expert's judgment in twenty minutes of quick cards, get their rulebook, and test whether the next person decides the same way.
</p>

<p align="center">
  <a href="https://preview-qcdx--unwritten.amplify.app"><b>Live app on AWS Amplify</b></a>
  &nbsp;·&nbsp; <a href="https://youtu.be/MNaJIjySj9s"><b>Demo video (2:34)</b></a>
  &nbsp;·&nbsp; <a href="https://preview-qcdx--unwritten.amplify.app/studio/">Studio</a>
  &nbsp;·&nbsp; <a href="https://preview-qcdx--unwritten.amplify.app/method/">How it works</a>
  &nbsp;·&nbsp; <a href="#results">Results</a>
</p>

<p align="center">
  <a href="https://github.com/agarwalpranay02/unwritten/actions/workflows/ci.yml"><img src="https://github.com/agarwalpranay02/unwritten/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/hosted%20on-AWS%20Amplify%20Gen%203-26231f" alt="Hosted on AWS Amplify Gen 3" />
  <img src="https://img.shields.io/badge/learning-runs%20in%20the%20browser-26231f" alt="Learning runs in the browser" />
  <img src="https://img.shields.io/badge/cost%20to%20run-%240-26231f" alt="Cost to run: $0" />
  <img src="https://img.shields.io/badge/license-MIT-26231f" alt="MIT license" />
</p>

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Unwritten landing page: a highlighter reveals rules hidden across the page, next to a live situation card, a learned rule and a judgment map" width="880" />
</p>

When someone who has made the same call for twenty years leaves (the shop owner who knows which stock to send back, the support lead who knows which refund to approve), the manual stays and the judgment goes. Ask them how they decide and you get the official policy. Show them a situation and ask what they would do, and you get the real answer.

Unwritten is built on that difference. The expert answers quick situation cards, on a laptop or on their own phone. A learning engine in the browser picks each next card to learn the most from it, and turns the answers into a **rulebook in plain words**, a **judgment map** of the decision, a **comparison with a second expert**, and a **successor test** for whoever takes over. The learning runs on the device: no answers are sent to an AI service, and it costs nothing to run.

Built for the AWS Amplify **Amplify Your Ideas** competition, in the *workplace efficiency* category.

## Results

The studio ships with simulated experts whose hidden rules are written down, so every claim can be checked. Unwritten interviews each one, and its model is scored against the hidden rules on **every situation the decision can face**. The baseline is the same interview with cards chosen at random. Ten runs per method; 95% confidence intervals in brackets.

| Simulated expert | Situations | Unwritten, 20 cards | Random, 20 cards | Unwritten, 30 cards | Random, 30 cards |
|---|---|---|---|---|---|
| Asha, slow-moving stock | 864 | 72.0% [67–77] | 72.9% | **83.9%** [80–87] | 79.8% |
| Ravi, slow-moving stock | 864 | **86.6%** [83–90] | 79.8% | **92.9%** [91–95] | 86.8% |
| Daniel, refund requests | 1,200 | **72.7%** [70–76] | 64.1% | **80.5%** [78–83] | 70.1% |
| Marco, prep for tonight | 120 | 68.3% [65–71] | 68.2% | 74.3% [72–77] | 76.1% |
| **Average** | | **74.9%** | 71.3% | **82.9%** | 78.2% |

Choosing cards by disagreement helps most where a decision has more situations than anyone could ask about (Daniel: +10 points at 30 cards). On Marco's kitchen, with only 120 situations, random cards cover the space and do as well. An earlier version that spent its first ten cards changing one detail at a time lost to random cards; the benchmark is why the method changed. The table lives in `src/data/results.json`, the same file the landing page shows; regenerate it with `npx vitest run -c vitest.tune.mts scripts/results.test.ts`, or open the studio's Lab, which runs the same benchmark (seed 2027, ten runs) in your browser and reproduces these numbers exactly.

**Two experts, one decision.** Asha and her nephew Ravi, who takes over her shop, would make the same call in only 44% of situations (the demo packs: 24 of her cards, 30 of his). Unwritten finds where: she sends slow stock back to the supplier, he discounts it. On Asha's twelve-card successor test he scores 8 of 12 (Cohen's kappa 0.54) and gets coaching on the three rules he missed. These come from the demo packs a first-time visitor opens: the 44% is what Compare shows, and the test score is what Ravi's hidden rules get on the studio's first successor test for Asha.

## Features

<p align="center"><img src="docs/screenshots/features.jpg" alt="The six parts of the studio, each with a live preview" width="880" /></p>

<table>
<tr>
<td width="50%"><img src="docs/screenshots/teach.jpg" alt="Teach view: a situation card, answer buttons, live stats and the judgment map drawing itself" /></td>
<td width="50%"><img src="docs/screenshots/interview.jpg" alt="Remote interview: the expert answers on a phone while answers stream into the studio" /></td>
</tr>
<tr>
<td><img src="docs/screenshots/map.jpg" alt="Judgment map with the smallest changes that would flip a call" /></td>
<td><img src="docs/screenshots/rulebook.jpg" alt="Rulebook: plain-language rules, confirmed by the expert" /></td>
</tr>
<tr>
<td><img src="docs/screenshots/compare.jpg" alt="Compare two experts: agreement, kappa and a split map" /></td>
<td><img src="docs/screenshots/lab.jpg" alt="Lab: Unwritten's questions against random questions, with confidence intervals" /></td>
</tr>
</table>

- **Teach with cards.** Each card is a situation from the expert's work; they tap what they would do, about five seconds a card. "Why this card?" explains every choice, and a live counter shows how often Unwritten already guesses their answer.
- **Interview on their phone.** Send a link or QR code. The expert answers on their own phone with no account, and every answer streams into the studio through the Amplify backend.
- **Contradiction check.** When nearly the same situation gets two different answers, Unwritten asks which is right, or what detail made the difference.
- **Judgment map and flip finder.** What the expert would do across any two details, and the smallest change that would flip any call.
- **Rulebook, checked with the expert.** Plain-language rules, each backed by the answers behind it. The expert confirms a rule, or says it is not quite right and answers a few situations it covers, and the rulebook relearns. Export as Markdown, print, or share a read-only link.
- **Compare two experts.** Agreement, Cohen's kappa, a split map and the clearest disagreements between two people making the same decision.
- **Successor test.** Twelve cards, everyday and edge cases. A score with a Wilson 95% interval, Cohen's kappa, and coaching grouped by the rule that was missed.
- **Any decision.** Describe your own in five minutes: numbers, yes-or-no facts, choices, and the actions available. Starter packs for retail, support and a kitchen are included.
- **Local-first and private.** Everything is stored in the browser (IndexedDB) and works offline. Nothing is uploaded unless you open an interview link or share a rulebook.

<p align="center">
  <img src="docs/screenshots/mobile-home.jpg" alt="Unwritten on a phone" width="250" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-interview.jpg" alt="The expert's interview cards on a phone" width="250" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-teach.jpg" alt="The studio on a phone" width="250" />
</p>

## How it works

<p align="center"><img src="docs/screenshots/architecture.jpg" alt="Architecture: the learning engine runs in the browser; AWS Amplify Gen 3 hosts the site and runs Postgres, the Data API and sign-in for interviews and sharing" width="880" /></p>

1. **The model.** After every answer, 21 small CART decision trees are fitted, each on a bootstrap sample of the answers and a random 70% of the details. Numeric thresholds are drawn at random inside each gap between answered values (as in extra-trees), so the trees disagree exactly where nothing has been asked yet. One more shallow tree on all answers becomes the rulebook. (`src/engine/model.ts`, `tree.ts`, `rules.ts`)
2. **The next card.** Every possible card (or a large sample, for big decisions) is scored by how evenly the committee's votes split, how far it is from answered cards, and how typical it is. Every third card explores the least-covered situation; when two answers differ in one number, the midpoint is asked to find where the decision flips. (`query.ts`)
3. **Insight.** Contradictions, minimal flips, the judgment map grid, expert comparison, and the successor test with Wilson intervals and Cohen's kappa. The Lab benchmark runs in a Web Worker. (`insight.ts`, `successor.ts`, `stats.ts`, `benchmark.ts`)
4. **AWS Amplify Gen 3.** Hosts the static Next.js export and runs the backend: managed Postgres behind a PostgREST Data API, and email sign-in. Three tables (`packs`, `interviews`, `interview_answers`) each have grants, row level security and policies in their migration: owners write their own rows, an expert holding an interview link can add answers while it is open, and anyone with a share link can read only what was published. (`migrations/`, `src/lib/cloud.ts`)

## Tech stack

| Area | What's used |
|---|---|
| **Learning engine** | TypeScript written from scratch, no ML libraries: CART with Gini impurity, bagged committee with random-subspace features and randomised thresholds, vote entropy, density-weighted query-by-committee, boundary bisection, rule extraction, counterfactual flip search, Wilson score intervals, Cohen's kappa, seeded PRNG for reproducible runs |
| **Frontend** | Next.js 16 (App Router, static export, Turbopack), React 19 with the React Compiler lint rules, TypeScript, Tailwind CSS 4, Motion, Lucide, Recursive variable font (its Casual axis writes the expert's rules) |
| **Browser platform** | IndexedDB through Dexie and live queries, Web Worker with Comlink, Clipboard, QR codes, installable web app manifest, print styles |
| **Backend (AWS Amplify Gen 3)** | Managed PostgreSQL, PostgREST Data API, email and password sign-in, row level security policies with column-level grants, SQL migrations, `@aws-amplifygen3/backend-client-js`, Zod validation of everything read or imported |
| **Agent tooling** | AWS Agent Toolkit `aws-amplify` skill (pinned in `skills-lock.json`) for the backend design, migrations and deployment; install log in [`docs/toolkit-evidence`](docs/toolkit-evidence) |
| **Accessibility and design** | Keyboard answering (1–6), visible focus, reduced-motion support, a colour-blind-validated action palette (checked with a CVD validator in light mode), text never coloured by series |
| **Testing** | Vitest engine tests (determinism, tree fitting, rules, queries, contradictions, flips, statistics, benchmark), Playwright end-to-end tests on desktop and mobile, including horizontal-overflow checks on every page |
| **CI/CD** | GitHub Actions: type-check, lint, unit tests, build, end-to-end tests; a scheduled keep-alive that stops the free-plan backend from pausing |
| **Hosting** | AWS Amplify Gen 3, Basic plan ($0), with the managed firewall on by default |

## Repository

```
src/engine/        the learning engine: trees, committee, card choice, rules, insight, stats, benchmark
src/components/    studio views, judgment map, interview cards, highlighter hero, logo
src/app/           pages: landing, studio, method, interview (/i/?id=), shared rulebook (/p/?id=)
src/lib/           IndexedDB storage, packs, and the Amplify backend client
src/data/          demo packs, generated by scripts/demo-packs.test.ts
migrations/        Postgres schema with grants, row level security and policies
tests/  e2e/       Vitest engine tests and Playwright end-to-end tests
scripts/           benchmark tuning, the results table, demo pack generation
amplify.jsonc      AWS Amplify Gen 3 app: build settings, sign-in and database limits
```

## Run it locally

```bash
npm ci
npm run dev        # http://localhost:3000, works fully offline; share and interview links need the backend
npm test           # engine tests
npm run build      # static export to out/
npx playwright test
```

## Deploy it on AWS Amplify for $0

```bash
aws amplifygen3 create --name unwritten
aws amplifygen3 deploy            # preview environment: site, database, migrations
aws amplifygen3 db lint --env preview
```

The Amplify Gen 3 Basic plan is free, and `amplify.jsonc` caps the database at its smallest size with one day of backups. On the free plan a backend nobody uses for 7 days is paused, so `.github/workflows/keep-alive.yml` makes two small reads every day. It finds the backend address and publishable key in the live site's own bundle (both public by design; the key only grants the anonymous role), so it needs no secrets. Point it at another deployment with the repository variable `SITE_URL`.

## Licence

MIT, see [LICENSE](LICENSE). Made by Pranay Agarwal.
