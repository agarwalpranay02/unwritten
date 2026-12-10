# AWS Agent Toolkit evidence

Unwritten was built with the `aws-amplify` skill from the [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws).

## Installed

```bash
npx skills add aws/agent-toolkit-for-aws/skills --skill aws-amplify -a kiro-cli -y
```

The install log is in [`install-aws-amplify-skill.txt`](install-aws-amplify-skill.txt), and the exact skill version is pinned in [`../../skills-lock.json`](../../skills-lock.json) (source `aws/agent-toolkit-for-aws`, skill path `skills/core-skills/aws-amplify/SKILL.md`).

## Used

The skill's references decided how the app was built and shipped:

| What the skill said | Where it shows up in this repo |
| --- | --- |
| Gen 3 apps are configured by `amplify.jsonc`; a static Next.js export needs no adapter and serves `out` (getting-started, Framework Adapters) | [`amplify.jsonc`](../../amplify.jsonc) `deploy` block, `output: 'export'` in [`next.config.ts`](../../next.config.ts) |
| Schema changes are timestamped files in `migrations/`, and each table's migration must also grant it, enable row level security and add its policies, using `(select auth.uid())` and a `text` owner column (backend-migrations-create, backend-auth-grants-rls) | [`migrations/`](../../migrations) |
| The publishable key is for clients: inline `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` at build and call `createClient` in the browser (backend-sdk-client) | `env` in [`next.config.ts`](../../next.config.ts), [`src/lib/cloud.ts`](../../src/lib/cloud.ts) |
| Email sign-in is configured under `backend.auth`; verification is off by default (backend-auth-config, backend-auth-signup-email) | [`amplify.jsonc`](../../amplify.jsonc) `backend.auth` |
| Database size and backup retention are set in `backend.database` (backend-deploy) | `maxBackendCapacityUnits: 1`, `backupRetentionDays: 1` |
| On the free plan an unused backend is paused after 7 days (backend-environments) | [`.github/workflows/keep-alive.yml`](../../.github/workflows/keep-alive.yml) |
| Deploy to `preview` first and check it; production only after the owner's go-ahead (Critical Rules) | the deploy below |

## Deployed

From AWS CloudShell, following the skill's workflow:

```bash
aws amplifygen3 app list
aws amplifygen3 create --name unwritten
aws amplifygen3 deploy
aws amplifygen3 db lint --env preview
```

![CloudShell output of aws amplifygen3 deploy: migrations applied, built, deployed, backend ready, site answers 200](cloudshell-deploy.png)

The database security lint the skill recommends, run against the deployed preview backend, reports no findings (`(0 rows)`):

```bash
aws amplifygen3 db lint --env preview --psql /usr/bin/psql
```

![CloudShell output of aws amplifygen3 db lint: 0 rows](cloudshell-db-lint.png)
