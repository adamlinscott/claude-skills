---
name: where-are-we
description: '[Adam''s Skills] Quick status of the current session: what is done and what is left. Checks how long it has been since the last message before this one. If the user has been active within the last half hour, it answers with just the two lists, plus one line naming any due audits. If they have been away longer, or the gap cannot be measured, it opens with a short paragraph on what the task actually is. Grounds the lists in git and files on disk, not memory. Report only: it changes nothing and does not resume work. Triggers on /where-are-we, or on the phrase "where are we" anywhere in the user''s message, with or without a question mark.'
allowed-tools: Read, Grep, Glob, Bash
---

# Where Are We

The user wants to know how far the work in this session has got. How much they need depends on
how long they have been gone, so measure that first.

**Tune here:** the user counts as *still active* if the last message before this one was under
**30 minutes** ago.

## 1. Measure the gap

```
node <skill-dir>/idle.mjs ${CLAUDE_SESSION_ID}
```

`<skill-dir>` is the folder this file is in. Resolve it from **this file's real path**:
`~/.claude/skills/where-are-we` is usually a link, and the script sits beside its target. It
prints one line of JSON:

- `{"lastMessageAt": ..., "minutesAway": n}` — the gap between now and the last message before
  the user's current one.
- `{"unknown": "<why>"}` — no transcript, or no earlier message. Treat as away.

Under the threshold: **active**. At or over it, or unknown: **away**. If in doubt, choose away.

## 2. Check the state before you write

Read the real state, not your memory of it: `git status`, `git diff --stat` against the base
branch, recent `git log`, the active todo list, and any plan or spec file written this session.
Do not call a piece of work done without confirming it is on disk. If a claim comes only from the
conversation and cannot be checked, mark it *(recalled)*.

## 3. The answer

**Active** — two short lists, nothing else but the due-audits line below:

**Done** — completed work, up to five bullets.

**Left** — what remains, in the order it will be done, up to five bullets. If something is
waiting on the user, say so on that bullet. If nothing is left, say `Nothing left.`

**Away** — the same two lists, preceded by one short paragraph (two to four sentences) saying
what the task is: what is being built or fixed, and why. Write it for someone who has forgotten
the session: no "as we discussed", no session-coined shorthand left unexplained, real file names.

When away, two more things, only when they have content:

- **Changed while you were away** — one or two plain sentences if the repo moved under them: new
  commits on the branch, a base branch that advanced, files they did not change. Goes after the
  paragraph, before the lists.
- **Update footnote** — if `/check-skill-updates` is installed, run it after the lists and append
  its one line if it has one. Skip it if *Left* opens with a half-applied edit.

**Due audits** — active or away, after everything above. Run
`node <tools>/audit-runs/check.mjs get <repo>` (`<repo>` is the current work tree). `<tools>` is
`../../tools/` from this file's **real path**: `~/.claude/skills/where-are-we` is a link, and
`..` taken from the link lands in `~/.claude/`, where no tools are.
When `anyDue` and at least one due audit is installed (`~/.claude/skills/<name>-audit` exists), end
with one plain line naming the due audits, how long since each ran, and how to run them: "The docs
and memory audits are due (never run here; last run 12 days ago). Say 'run the audits', or close with
/are-we-done to be offered them." Name /are-we-done only when `~/.claude/skills/are-we-done` exists;
otherwise name the due audits' own commands ("run /docs-audit and /memory-audit"). It runs nothing
itself. Otherwise say nothing.

Follow the *Sentence-level shaping* rules in the `ttp` skill (`../ttp/SKILL.md`, or
`~/.claude/skills/ttp/SKILL.md` when installed) for both.

## 4. Stop

No closing question, no offer to continue. The one exception is the due-audits line above, which
says how to run them and runs nothing. If the user's message asked for something else as
well, answer that after the status.

## Edge cases

- **Nothing has happened yet in this session.** Say so in one line, and give the repo state from
  step 2 only if there is uncommitted work.
- **Half-applied edit or incoherent working tree.** Put it first under *Left*, plainly.
- **Compacted session.** The transcript still holds what compaction took out of context. Run
  `node <tools>/transcript/read.mjs` (`<tools>` as for the due-audits check)
  and write from it and your context together. If it prints `unknown`, write from what survives
  and say in one line where the detail runs out.

## Not this skill

`/reground` also takes stock, but it distrusts the session and re-anchors the *agent* to code
evidence. `/where-are-we` trusts the session and re-orients the *user*. If the work itself has
gone off the rails, that is `/reground`.
