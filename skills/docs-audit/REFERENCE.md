# docs-audit reference

Commands and layouts for [SKILL.md](SKILL.md). Read the section you need.

## 1. The tools

Both scripts live in the clone this skill is linked from. Resolve them from **this file's real
path** (`~/.claude/skills/docs-audit` is a link; its target's `../../tools/` holds them), not from
the working directory. Each prints one JSON line and exits 0, or prints `{"error": "..."}` and
exits 1. Run them on their own, not in a pipeline.

```
node <tools>/docs-refs/check.mjs scan <repo> [--scope whole|branch|mine] [--base <ref>]
node <tools>/docs-refs/check.mjs parts <doc> --header <file> --limit <n> --out <dir>
node <tools>/docs-refs/check.mjs same <posted> <original>
node <tools>/audit-runs/check.mjs get <repo>
node <tools>/audit-runs/check.mjs mark docs <repo>
```

- `scan`'s one line can run past the shell tool's output cap (87 KB on a large repo), so redirect
  it to a file in the run's temp dir, `... scan <repo> > <tmp>/scan.json` (a redirect, not a
  pipeline), and read that file. It gives `totals` and, per doc, `bytes`, `tokens`, `frontmatterKeep`, `refs` (with
  `resolves`), `inbound` (`via` link, path, name or adr-number), `readByCode`, `secrets` (line and
  kind, never the value), `mentions`, `lastCommit` and `otherBranches`. `mentions` is
  `[{line, kind: "user"|"issue", text}]`: GitHub `@user` mentions and `#N` / `owner/repo#N`
  references outside fenced code and inline code, where they would notify someone or put a link
  on that issue's timeline once filed. Email addresses are not mentions; an `.html` doc has none,
  since it is filed inside a fence. A doc over 5 MB has only `path`, `bytes`, `tokens` and
  `skipped: "too large"`: hold it, never file or delete it, and name it in the batch as too large
  to check. `instructionFiles` lists CLAUDE.md, CLAUDE.local.md, AGENTS.md and GEMINI.md at any
  depth; those are `/context-audit`'s, not docs. Scope: `whole` for a direct or due
  run; `branch` for a chained run that isn't due (`--base` defaults to the default branch);
  `mine` on the Simple track.
- `parts` writes the header plus the doc into numbered files in `<dir>`, split at line boundaries
  under `<n>` characters, HTML fenced past its longest backtick run. Part 1 is the issue body (or
  the first comment); the rest are overflow comments, in order.
- `same` compares a read-back with its part after normalising line endings and trailing spaces:
  `{same, firstDiffLine}`.
- `get` says whether `audits.docs.due`. `mark docs` only after a whole-repo run, or any run on
  the Simple track.

The track: `<CLAUDE_SKILLS_HOME or ~/.claude>/.claude-skills-install.json` holds
`{"track": "simple"|"advanced"}`. Missing means advanced.

Keep all scratch files (headers, parts, read-backs, redacted copies) in `mktemp -d`, outside the
repo, so none of them is committed.

## 2. Finding the tracker

Adapted from `/raise-issue`'s ladder. Stop at the first hit; run them in order so the
authoritative answer wins.

| # | Look at | Tells you |
|---|---|---|
| 1 | `docs/agents/issue-tracker.md` | **Authoritative.** Follow its conventions exactly. |
| 2 | `git remote -v` | The host: GitHub, GitLab (hosted or self-hosted), Bitbucket, or nothing. |
| 3 | `gh auth status`, `glab auth status` | Whether you can post. Separates reachable from found-but-unreachable. |
| 4 | `.github/ISSUE_TEMPLATE/`, `.gitlab/issue_templates/` | A tracker in use, and the fields it expects. |
| 5 | `CONTRIBUTING.md`, README badges, tracker URLs in docs | A Jira project or Linear team the remote doesn't name. |
| 6 | `.mcp.json`, `~/.claude.json` | A Jira, Linear or Shortcut server. It identifies the tracker; filing there is still by paste (§5). |
| 7 | Nothing | No tracker. |

| State | Looks like | What happens |
|---|---|---|
| **Reachable** | `gh`/`glab` authenticated, and the read check below works | §4, automatic. |
| **Found but unreachable** | CLI missing or logged out, 403, "issues are disabled" | §5 printout plus the literal fix (`gh auth login`, `glab auth login --hostname <host>`, "ask a repo admin to enable Issues under Settings → General → Features"). Nothing deleted. |
| **No tracker** | Nothing after looking properly | §5 printout plus one question: where should plans go? Nothing deleted. |

A 403 is found-but-unreachable, never "no tracker". Read check before filing anything:
`gh issue list --limit 1` / `glab issue list --per-page 1`.

Once confirmed, offer to write `docs/agents/issue-tracker.md` in the form `/raise-issue` uses,
with the line "Inferred from `git remote -v` by `/docs-audit` on <date>. Edit freely." It goes in
the batch's commit.

Visibility, for the batch: `gh repo view --json visibility --jq .visibility` for the repo, and
the same with `<owner/repo>` when the tracker is another repo. For other trackers, the project's
settings, or "unknown" with that said.

## 3. Issue header

Write it to `<tmp>/header.md` and pass it to `parts`. If the repo has an issue template, put this
header and the doc in its description field and fill the rest briefly.

```
Moved from `<path>` by /docs-audit on <YYYY-MM-DD>. <One line: what this was.>
<One line: why it moved, e.g. "Plans live in the tracker; the repo keeps only what the code can't show.">

File at the commit this text was taken from: <permalink>

docs-audit source: <path>
docs-audit commit: <sha>

---

```

- `<sha>` is `git rev-parse HEAD`. Permalink: `https://github.com/<owner>/<repo>/blob/<sha>/<path>`
  (GitLab: `https://<host>/<group>/<project>/-/blob/<sha>/<path>`), which also keeps an `.html`
  doc viewable rendered. When `git branch -r --contains <sha>` is empty, replace the permalink
  line with "The commit this was taken from isn't on the remote, so there is no link."
- Keep the two `docs-audit` lines separate and unchanged: search matches on the source line, and
  later commits don't break it.
- Redacted doc: run `parts` on the redacted copy, and add "Redacted at the user's request: <what
  kind, which lines>." under the why line.
- Title: the doc's own first heading, else its file name, then ` (from <path>)`.

## 4. Filing with gh and glab

Limits for `--limit`: GitHub 65000 (under its 65,536-character cap, with margin), GitLab 1000000.

**Confirm a named issue first.** For each issue a doc names:

```
gh issue view <n> --json title,url
```

The URL must contain `/issues/` (a PR's has `/pull/`) and the title must match the doc's
question. Otherwise search by the doc's title below; nothing matching means asking.

**Search, then search again right before each create.**

```
gh issue list --state all --search '"docs-audit source: <path>" in:body,comments' --json number,title,state,url
gh issue list --state all --search '"<title>" in:title' --json number,title,state,url
```

Search is approximate: open each hit and confirm the exact `docs-audit source: <path>` line before
treating it as the same doc. A match means comment on it instead of creating.

**Post.** `gh issue create` and `gh issue comment` print the URL; take the issue number and
comment id (`#issuecomment-<id>`) from it.

```
gh issue create --title "<title>" --body-file <dir>/<part 1>
gh issue comment <n> --body-file <dir>/<part k>        # each overflow part, in order
gh issue close <n> --reason completed                  # built plan with no issue of its own
```

On an issue that already tracks the doc, every part is a comment; the body is never edited.

GitLab (`glab` has no body-file flag, so through its API; `@<file>` reads the value from disk):

```
glab api -X POST projects/:id/issues -F title="<title>" -F description=@<dir>/<part 1>
glab api -X POST projects/:id/issues/<iid>/notes -F body=@<dir>/<part k>
```

**Read back, then compare.** One posted file per part.

```
gh issue view <n> --json body --jq .body > <tmp>/posted-1.md
gh api repos/{owner}/{repo}/issues/comments/<id> --jq .body > <tmp>/posted-<k>.md
glab api projects/:id/issues/<iid> --jq .description > <tmp>/posted-1.md
glab api projects/:id/issues/<iid>/notes/<note-id> --jq .body > <tmp>/posted-<k>.md
node <tools>/docs-refs/check.mjs same <tmp>/posted-<k>.md <dir>/<part k>
```

Every part must come back `same: true`. Otherwise the doc is held, its file stays, and the summary
names it with `firstDiffLine`.

## 5. Paste printout (Jira, Linear, others, unreachable, none)

Run `parts` with `--limit 30000`, or the tracker's documented limit. Then print, per issue:

```
── Issue <i> of <n>: <title> ─────────────────────
Tracker: <Jira project / Linear team / "not decided yet">
Body: <dir>/<part 1>          (paste its contents as the description)
Comments, in order: <dir>/<part 2>, <dir>/<part 3>
Attach: <path in the repo>    (the original file)
```

Then one AskUserQuestion: "Filed all", "Filed some" (which), "Not yet". Delete only the docs
confirmed filed; the rest stay and are named in the summary.

## 6. Whole-repo runs: their own branch and worktree

**Earlier runs, on every run, before the scan.** `node <tools>/audit-runs/leftovers.mjs <repo>`
lists every `docs-audit/*` and `context-audit/*` branch with a `state`. Each removal is its own
command:

- `merged`: `git worktree remove <path>` if it has one, then `git branch -D <branch>`. One line
  says what went.
- `open` or `pushed`: on the remote already. Remove its worktree; keep the branch for its PR. For
  `pushed`, say gh couldn't check for a PR.
- `unshipped`: say so first thing, with the branch and its commit subject, and ask per branch
  (AskUserQuestion, up to four at a time): **Open a PR now** (recommended), done as in *Shipping*
  below, or **Drop it** (remove the worktree, delete the branch).

A worktree with `dirty: true` is never removed: name it and its uncommitted files.

**The new run's worktree**, before the scan:

```
git symbolic-ref --short refs/remotes/origin/HEAD          # origin/<default>; else gh repo view --json defaultBranchRef
git fetch origin <default>
git worktree add --no-track -b docs-audit/<YYYY-MM-DD> ../<repo-name>-docs-audit-<YYYY-MM-DD> origin/<default>
```

If that branch exists already, add `-2`. Scan, file and commit in the worktree. Other branches
that touched each removed or split doc: `git log --all --format=%D -- <path>` (or the scan's
`otherBranches`). On "not now", remove the worktree and then the branch, each as its own command:
`git worktree remove <path>`, `git branch -D docs-audit/<date>`.

**Shipping**, after the commit:

```
git -C <worktree> push -u origin docs-audit/<date>
gh pr create --base <default> --head docs-audit/<date> --title "<commit subject>" --body "<the batch, as approved>"
git worktree remove <worktree>                 # its own command, once the push succeeded
```

`glab mr create` on GitLab. If the repo has a `GIT_WORKFLOW.md`, its *Pull requests* and *Commits*
lines set the base and title format. Never merge, whatever that file lets agents do. A failed push
keeps the worktree, and the summary says what failed and the command that finishes it. A push with
no PR tool gives the branch and the host's link for opening one.

Other runs on the default branch: `git switch -c docs-audit/<YYYY-MM-DD>` before the first change.

Dirty check, before the batch is shown and so before anything is filed:
`git status --porcelain -- <paths>` over every doc in the batch and every file it edits. A path
with output is asked about with the other questions (§7), or held. On a whole-repo run, run it in
the tree the run started from (`git -C <that tree> status --porcelain -- <paths>`), not only in
the new worktree.

## 7. The batch

Questions first (AskUserQuestion, at most four per call), only where the answer depends on the
user: built or not on mixed evidence, fits nowhere, read by code, a secret hit, keep on purpose,
uncommitted changes in a path the batch touches (§6).
Then the batch, grouped by kind, one line per doc with its reason:

```
Docs audit: <repo>, <scope>: <n> docs, ~<tokens> tokens
Tracker: GitHub <owner/repo> (public); this repo is private
Branch: docs-audit/2026-11-26, pushed as a pull request on approval

To the tracker, then deleted (<n>)
  docs/designs/sync.md (14 KB) → new issue: plan, not built (none of the 6 files it names exist)
    notifies @alice, @bob · links from #12, acme/api#7
  docs/research/v2-identity.md → comment on #2 "<title>": the question it answered (the doc names #63, a PR since the issues moved)
Built plans, onto their issues (<n>)
  docs/designs/export.md → comment on #41 "<title>" (closed; 4 commits cite #41)
Deleted, the code shows it (<n>)
  docs/arch/overview.md: code tour. Gotcha "<one line>" → CLAUDE.md
ADR splits (<n>)
  docs/adr/0004-privacy.md (12 KB, 5 decisions) → keeps the decision it was created with; new 0012–0015; old text → new issue
    citations: src/auth.ts:12 "ADR 0004" → 0013 · README.md:40 stays 0004 (the stub forwards)
Kept (<n>)
  docs/contracts/ (marked keep): contract with code outside this repo
  docs/pricing-strategy.md: read by code (packages/server/src/plan-limits.test.ts:234)
Held (<n>)
  docs/hosting/db.md: secret, line 14 (password pair); your call above
Links repointed (<n>)
  README.md:22 → the new issue · CLAUDE.md:3 → docs/adr/0012-<slug>.md
Other branches touching removed docs: feature/gtm (docs/gtm.md)

Docs: ~130K → ~38K tokens (projected)
```

Under each filed doc with `mentions`, one indented line: who the filing would notify (the `user`
mentions) and which issues would get a timeline link (the `issue` ones). Leave the line out when
it has none. Leave out empty groups. Then one AskUserQuestion: **Apply all** (recommended), **Apply with
changes** (they say what; show the changed lines and ask once more), **Not now**.

## 8. Applying

After every read-back passed (§4) or every paste was confirmed (§5):

```
git rm -- <deleted paths>                      # its own command, nothing chained
# then the edits and new files, with Edit / Write
git add -- <new and edited paths>
git commit -m "docs: move <n> docs to the tracker, split ADR <NNNN> (#<a>, #<b>)" -- <every path in the batch>
```

`git commit -- <paths>` takes only those paths, so nothing else staged rides along. Never
`--no-verify`; a failing hook stops the run and is reported. A whole-repo run then ships the branch
and removes its worktree (§6); other runs don't push.

The decision an old ADR keeps: `git log --follow --reverse --format=%h -- <old ADR>`, first line,
then `git show <sha>:<old ADR path at that commit>`, cut to the decision the title names. If the
title names two, or one that version doesn't hold, ask.

New ADR dating: a date the ADR's text gives for the decision wins. Otherwise list the versions
oldest first, `git log --follow --reverse --format="%h %as" -- <old ADR>`, and read each
(`git show <sha>:<old ADR path at that commit>`) until one states the decision in any wording; that
commit's date is the one. Not `git log -S` on today's sentence: after a rewrite it dates the
rewrite. If that commit only moved or imported the file, write "decided by <date>".

## 9. Summary

```
Docs audit: <n> moved to the tracker, <n> deleted, <n> ADRs split, <n> kept, <n> held.
Commit <short sha> on docs-audit/2026-11-26: PR #57 <url>
Issues: #101 — <title>; #63 — <title> (comment)
Held: docs/hosting/db.md (secret, waiting on you); docs/x.md (read-back differed at line 212)
Docs: ~130K → ~38K tokens (estimated, bytes/4)
```

The before figure is the first scan's `totals.tokens`; the after is a rescan after the commit.
A declined batch prints the before and the projected after, labelled projected. No docs at all:
"No docs to audit" and no token line. Nothing failed the test: "docs/ holds only its homes" and
the token line with before equal to after.

## 10. Undo

```
git revert <sha>                               # brings every file back
gh issue close <n> --reason "not planned" --comment "Restored to the repo by revert <sha>."
gh api -X DELETE repos/{owner}/{repo}/issues/comments/<id>    # a comment added to an existing issue
```

Before the branch is merged, closing its PR and deleting the branch (`git push origin --delete
docs-audit/<date>`, then `git branch -D docs-audit/<date>`) is enough on the repo side.
