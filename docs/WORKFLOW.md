# Workflow
1. One-time per clone: `git config core.hooksPath .githooks` (plus `pull.ff only`, `fetch.prune true`).
2. Start each milestone from an up-to-date main: `git switch main && git pull --ff-only`.
3. Work on `m/<id>-<slug>` (e.g. `m/p1.4-ci`); small commits named `P1.4: <what>`.
4. Hooks: pre-commit lints the changed app (`lint-api` / `lint-web`); pre-push runs `make ci` and blocks on failure.
5. Emergency only: skip hooks with `git commit --no-verify` / `git push --no-verify`.
6. When the milestone's checks pass: `git switch main && git merge --no-ff m/<id>-<slug> && git push origin main`.
7. Then delete the branch: `git branch -d m/<id>-<slug>` (and the remote branch if it was pushed).
8. GitHub Actions (`.github/workflows/ci.yml`) re-runs the same targets on push to main and on PRs.

## Review helpers (.claude/)
Advisory only: they report findings and never edit code. `make ci` stays the gate. Adapted from
everything-claude-code (MIT); see `.claude/THIRD_PARTY_NOTICES.md`.

| Helper | Use it when |
|---|---|
| `security-review` skill (`.claude/skills/`) | Before merging any milestone that adds or changes API routes, auth, consent, uploads, admin writes, logging or AI calls. Walk the checklist; record the result in the milestone report under "Security notes". |
| `security-reviewer` agent (`.claude/agents/`) | Same triggers, for an independent read-only pass over `git diff main...HEAD`. |
| `fastapi-reviewer` agent (`.claude/agents/`) | Any milestone that changes `apps/api` (routes, schemas, services, migrations, tests). |
| `fastapi` rule (`.claude/rules/`) | Loaded automatically when working on `apps/api/**/*.py`. |

Findings need more than 80% confidence; HIGH/CRITICAL need `file:line` proof. CRITICAL blocks the merge,
HIGH is fixed before merge, MEDIUM/LOW are noted. Fixes go in normal commits on the milestone branch.

