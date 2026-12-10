<p align="center"><img src="public/icon.svg" width="72" alt="Unwritten logo: a pen nib whose slit grows into a decision tree"></p>

<h1 align="center">Unwritten</h1>

<p align="center"><b>Every expert runs on rules nobody wrote down. Unwritten writes them down.</b></p>

<p align="center">
  <a href="#live-demo">Live demo</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#deploy-it-on-aws-amplify-for-0">Deploy</a>
</p>

![Unwritten landing page: a highlighter reveals hidden rules across the page](docs/landing.jpg)

When someone who has done a job for twenty years leaves, the manual stays and the judgment goes. Ask them how they decide and you get the official policy. Show them a situation and ask what they would do, and you get the real answer.

Unwritten is built on that difference. The expert answers quick situation cards. A small learning engine in the browser picks each next card to learn the most from it, then turns the answers into:

- a **rulebook** in plain language, every rule backed by the answers behind it,
- a **judgment map** of the decision, with the smallest change that flips each call,
- a **contradiction check** for answers that disagree with each other,
- a **successor test** that scores whoever takes over, with a confidence interval and coaching per rule.

It runs entirely in the browser, costs nothing to run, and sends no answers to an AI service.

## Live demo

**Live app:** the Amplify URL is added here after deployment.

Open the studio and press *Let simulated Asha answer 10* a few times. Asha is a simulated shopkeeper whose answers come from hidden rules, so you can watch Unwritten find them and check its work: the map and the rulebook show how closely they match her hidden rules.

| Teach | Judgment map |
| --- | --- |
| ![Teach view with a situation card and live stats](docs/teach.jpg) | ![Judgment map with the flip finder](docs/map.jpg) |
| **Rulebook** | **Lab** |
| ![Rulebook of plain-language rules](docs/rulebook.jpg) | ![Benchmark of active versus random questioning](docs/lab.jpg) |

## How it works

| Part | What it does | Where |
| --- | --- | --- |
| Committee model | 21 small CART decision trees, each fitted on a bootstrap sample and a random 70% of the details, with thresholds drawn at random inside each gap (extra-trees style), so they disagree where nothing has been asked yet. | `src/engine/model.ts`, `src/engine/tree.ts` |
| Next-card choice | Scores every possible card (or a sample, for big packs) by committee disagreement, distance from answered cards and typicality. Every third card explores; boundary probes bisect between two answers that flip. | `src/engine/query.ts` |
| Rulebook | One shallow explainer tree; each leaf becomes a rule, phrased with the card's own wording and the values the expert actually saw. | `src/engine/rules.ts` |
| Insight | Contradictions (same or nearly the same card, different answers), minimal flips, and the judgment map grid. | `src/engine/insight.ts` |
| Successor test | About 60% everyday cards (one per rule) and 40% edge cards. Score with a Wilson 95% interval and Cohen's kappa; misses grouped by rule. | `src/engine/successor.ts`, `src/engine/stats.ts` |
| Benchmark | Interviews simulated experts with known rules, with Unwritten's card choice and at random, over many seeds, and scores both on every situation. Runs in a Web Worker in the Lab. | `src/engine/benchmark.ts`, `src/workers/bench.worker.ts` |

The benchmark is honest about its limits. On the three simulated experts, Unwritten's choice of cards beats random choice by a modest margin, and the Lab shows it with confidence intervals. An earlier version that spent its first ten cards changing one detail at a time lost to random, and the benchmark is why it changed. Read the full method on the [How it works page](src/app/method/page.tsx).

## Stack

- **Next.js 16** (App Router, static export) with **React 19**, TypeScript and Tailwind CSS 4
- **Engine:** plain TypeScript, no ML libraries; Web Worker plus Comlink for the benchmark
- **Storage:** Dexie on IndexedDB, local-first; packs export and import as validated JSON (Zod)
- **Motion** for card transitions, **Lucide** icons, the **Recursive** variable font (its Casual axis writes the expert's rules)
- **AWS Amplify Gen 3:** hosting plus a backend with managed Postgres, a PostgREST Data API and email sign-in, used only to save a pack and share a read-only link. Row level security keeps every pack private to its owner until it is published.
- **Tests:** Vitest (18 tests), plus GitHub Actions CI

## Built with the AWS Agent Toolkit

The `aws-amplify` skill from the [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws) guided the backend design (migrations with grants and row level security, the publishable-key client, static export settings) and the deployment. It is pinned in `skills-lock.json`; install it with:

```bash
npx skills add aws/agent-toolkit-for-aws/skills --skill aws-amplify -a kiro-cli
```

The install log is in [`docs/toolkit-evidence`](docs/toolkit-evidence).

## Run it locally

```bash
npm ci
npm run dev        # http://localhost:3000
npm test           # engine tests
npm run build      # static export to out/
```

Without backend variables the app runs fully offline; only share links are switched off.

## Deploy it on AWS Amplify for $0

Unwritten is set up for Amplify Gen 3 (`amplify.jsonc`), which deploys the static site and the backend with one command. The Amplify Gen 3 Basic plan is free, and the config caps the database at the smallest size.

```bash
aws amplifygen3 create --name unwritten
aws amplifygen3 deploy            # preview environment
```

`migrations/` creates the `packs` table with its grants, row level security and policies. On the free plan a backend nobody uses for 7 days is paused; `.github/workflows/keep-alive.yml` reads one published pack every three days once you set the repository variables `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` (the publishable key only grants the anon role).

## Project layout

```
src/engine/        the learning engine (pure TypeScript, tested)
src/components/    studio views, judgment map, hero, logo
src/app/           pages: landing, studio, method, shared rulebook (/p/?id=)
src/lib/           IndexedDB storage and the optional cloud layer
migrations/        Postgres schema with row level security
tests/             Vitest engine tests
```

## License

MIT, see [LICENSE](LICENSE). Made by Pranay Agarwal.
