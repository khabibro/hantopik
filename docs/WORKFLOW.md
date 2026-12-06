# Workflow
1. One-time per clone: `git config core.hooksPath .githooks` (plus `pull.ff only`, `fetch.prune true`).
2. Start each milestone from an up-to-date main: `git switch main && git pull --ff-only`.
3. Work on `m/<id>-<slug>` (e.g. `m/p1.4-ci`); small commits named `P1.4: <what>`.
4. Hooks: pre-commit lints the changed app (`lint-api` / `lint-web`); pre-push runs `make ci` and blocks on failure.
5. Emergency only: skip hooks with `git commit --no-verify` / `git push --no-verify`.
6. When the milestone's checks pass: `git switch main && git merge --no-ff m/<id>-<slug> && git push origin main`.
7. Then delete the branch: `git branch -d m/<id>-<slug>` (and the remote branch if it was pushed).
8. GitHub Actions (`.github/workflows/ci.yml`) re-runs the same targets on push to main and on PRs.
