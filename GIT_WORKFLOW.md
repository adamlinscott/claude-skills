# Git workflow

> Source of truth for branches, reviews, releases and deploys in this repo. For people and agents.
> Change any value. Keep the headings and the `- key: value` lines.

## Summary

- Model: GitHub flow
- Default branch: `main`
- Ship it means: merged to `main`; users get it by pulling `main`
- Ship it ends at: `merged`

## Branches

| Branch | Protected | Purpose | Deploys to |
|---|---|---|---|
| `main` | no | Released skills. Installs clone and pull it. | none |

## Working branches

- Branch from: `main`
- Name: `adamlinscott/<Short-description>`
- Types: none
- Delete after merge: no

## Commits

- Format: Conventional Commits, e.g. `feat(ship-it): follow GIT_WORKFLOW.md`
- Signed: no

## Pull requests

- Required into: `main`
- Approvals: 0
- Reviewers: none required
- Required checks: none
- Keep current with base: merge
- Merge method: merge commit
- Merged by: author, or an agent

## Environments

- None

## Releases

- Trigger: merge to `main`
- Versioning: none
- Changelog: none
- Approval: none

## Hotfixes

- Branch from: `main`
- Route: same as any change

## Rollback

- How: revert the merge commit on `main`

## Agents

- May push to protected branches: no
- May merge pull requests: yes
- May deploy: no deploys in this repo

## Notes

- Installed copies update through `/check-skill-updates`, which pulls `main`.
