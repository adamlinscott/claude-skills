# Git workflow

> Source of truth for branches, reviews, releases and deploys in this repo. For people and agents.
> Change any value. Keep the headings and the `- key: value` lines.

## Summary

- Model: trunk-based
- Default branch: `main`
- Ship it means: merged to `main` and live in `production`
- Ship it ends at: `production` (one of: `pull request`, `merged`, an environment below)

## Branches

| Branch | Protected | Purpose | Deploys to |
|---|---|---|---|
| `main` | yes | Released code. Always deployable. | `production` |

## Working branches

- Branch from: `main`
- Name: `<type>/<short-description>`
- Types: `feat`, `fix`, `chore`, `docs`
- Delete after merge: yes

## Commits

- Format: Conventional Commits, e.g. `fix: handle empty cart`
- Signed: no

## Pull requests

- Required into: `main`
- Approvals: 1
- Reviewers: anyone with write access; CODEOWNERS for owned paths
- Required checks: `test`, `lint`
- Keep current with base: rebase
- Merge method: squash
- Merged by: author, after approval

## Environments

| Environment | Deploys from | Trigger | Approval | Verify |
|---|---|---|---|---|
| `production` | `main` | push to `main` (`.github/workflows/deploy.yml`) | none | `GET https://example.com/version` returns the commit SHA |

## Releases

- Trigger: merge to `main`
- Versioning: none
- Changelog: none
- Approval: none

## Hotfixes

- Branch from: `main`
- Route: same as any change

## Rollback

- How: revert the commit on `main`; the deploy runs again

## Agents

- May push to protected branches: no
- May merge pull requests: after approval
- May deploy: yes

## Notes

- None
