# are-we-done — reference

The sweep in detail, and the three output templates verbatim.

## The sweep

Deterministic means the same seven sources every run, in the same order, whether or not the
session "feels" finished. Skipping a source because it looks unlikely is how a yes becomes wrong.

### 1. Todo list

Read the active todo list. Anything not `completed` is a hit — including items marked
`in_progress` that the conversation later moved past.

### 2. This session's own promises

Re-read the session for commitments and loose ends, not for a summary. The phrasings that matter:

- "I'll do X next" / "then we can" / "the next step is"
- "for now" / "leaving that" / "we can come back to" / "in a follow-up"
- "we should also" / "it might be worth"
- "one option is…" presented as a choice and never chosen
- any question you asked the user that the next message did not answer
- anything a review, subagent, or `/fresh-eyes` report raised that was never dispositioned

Each of these is a hit until you can point at where it was decided.

**Read the whole session, not just your context.** Compaction summarises what you can see, and
the promises made earliest are the ones most likely to have been summarised away. The transcript
on disk still holds every message. Run this every time:

```
node <repo>/tools/transcript/read.mjs
```

`<repo>` resolves as for the stray-processes check (leg 7). The first line is JSON:
`compactions` is how many times this session was compacted. When it is 0, your context is the
whole session and nothing follows. Otherwise the conversation before the last compaction follows:
what the user typed, the prose you wrote, and each question you asked with the answer that came
back. Tool calls and their output are left out. When it is long, redirect it to a scratch file and
grep it for the phrasings above, then read around each hit.

Sweep it exactly as you sweep your context, and treat both as one conversation: a promise made
before the compaction is closed if anything later, on either side of the line, decided it. A
compaction summary is not the record, and when it disagrees with the transcript, the transcript
wins.

Only if the script prints `unknown`, or fails, record a hit of its own: `context: transcript
unreadable, early promises not checked`. A yes then reads *nothing undecided in what I can still
see*, not *nothing undecided*. Never put "was the session compacted?" or "did I promise anything
earlier?" to the user: that hands them the sweep this skill exists to do.

### 3. Work tree

```
git status --porcelain=v1 -b     # uncommitted, untracked, branch vs upstream
git diff --stat                  # size and shape of what is unstaged
git log --oneline -5             # what actually landed
```

Hits: uncommitted edits from this session, untracked files that look like session output,
`<<<<<<<` conflict markers, an interrupted merge/rebase/cherry-pick (`.git/MERGE_HEAD`,
`rebase-merge/`), or a multi-file change where only some files were updated.

Uncommitted work is not automatically a blocker — plenty of sessions end with an intentionally
dirty tree. It is a hit that needs a decision: commit, keep, or discard.

Earlier audit runs, from any session:

```
node <repo>/tools/audit-runs/leftovers.mjs <work-tree>
```

Each `unshipped` run is `AMBIGUOUS`, never "left for the user": approved audit work that no PR
carries gets forgotten. Its question names the branch and its commit subject, with **Open a PR now**
(recommended) or **Drop it**; the gate only asks, and the answer is carried out after it as any
other "do it now". `open`, `pushed` and `merged` runs are not hits; the audits clear their
worktrees on their next run.

### 4. Markers introduced by this work

Three legs, all of them, because a session that ends dirty is the normal case and a marker
written ten minutes ago has not been committed yet:

```
git diff -U0                       # unstaged
git diff --cached -U0              # staged
git diff -U0 <range>               # committed this session
```

Pipe each through `grep -nE '^\+.*(TODO|FIXME|XXX|HACK)[:( ]'` — added lines only. The word
boundary and trailing punctuation matter: an unbounded pattern matches any added line that merely
*mentions* the word, so a doc or a skill file that talks about TODO markers reports itself.
Discard any hit that is prose about markers rather than a marker.

**The third leg's range.** It must cover the commits *this session* made, and only those:

1. Commits you made this session are identifiable from the session record → use
   `<first-such-commit>~1..HEAD`.
2. Otherwise fall back to `$BASE...HEAD`, resolving `$BASE` first-match-wins:
   `git symbolic-ref --short refs/remotes/origin/HEAD` (strip `origin/`), else `main`, else
   `master`. Say in the output that the range may include earlier sessions' commits.
3. `$BASE` does not resolve, **or** the session committed onto the base branch itself (where
   `$BASE...HEAD` is empty): drop the third leg and say so. Never run an unresolved placeholder,
   and never read an empty range as a clean sweep — those are different facts.

A marker the session wrote is an open point; a marker that was already in the file is someone
else's, and out of scope. If in doubt, `git log -S` the line or leave it out — a false hit here
is noise, and noise is what stops this gate being run.

### 4b. The severity floor

Strict is the default: an uncommitted tree and "not verified since the last edit" are `AMBIGUOUS`
and force a no. The floor lifts for one specific ambient state at a time, only on evidence about
how *this* project actually works.

**Evidence that lifts "not verified since the last edit":**

- CI runs the suite on push or merge, and this session pushed or merged — a workflow file plus an
  actual push, not the workflow file alone.
- The user ran the tests themselves this session, or said they test manually before merging.
- A recorded workflow note for this project says so (below).

**Evidence that lifts "uncommitted tree":**

- The user's own pattern, stated or recorded: they commit at the end, or review the diff before
  committing, and a dirty tree at session end is normal for them.
- The session already decided what happens to the tree ("leave it, I'll commit in the morning") —
  that is a `DEFERRED` item, not an ambient state, and needs no floor at all.

**What lifting does and does not do.** A lifted state is still named — the yes sentence says
"tree left dirty; CI covers the suite on push" — it just stops forcing a no. Lifting is per
state: CI evidence says nothing about the tree, and vice versa. Absent evidence, stay strict; an
assumption that CI probably covers it is precisely the invented closure this skill forbids.

**Recording the workflow.** If you observe a stable pattern that is not yet recorded — CI green
on every merge, or a user who always commits last — you may **offer once**, at the very end, to
save it to this project's Claude memory so later sessions inherit the floor. Never write it
silently, and never widen an existing note beyond what you actually saw. Read the memory every
run; write it only when asked. This is the one thing the skill may persist, and it lives outside
the work tree — the repo stays untouched either way.

### 5. Verification state

Establish, from the session record rather than from memory: which of tests / typecheck / lint /
build ran, whether they ran **after the last edit**, and what they returned. Nothing run since
the last change is itself an open point — phrase it as "not verified since the last edit", never
as "passing".

### 6. Referenced work items

Collect every `#123`, `ABC-456`, PR link, or issue URL mentioned this session, then resolve each
to its title:

```
gh issue view 123 --json title
gh pr view 45 --json title
```

Output format, always: `#123 — Exact issue title`. Never a bare number.

When resolution fails — no `gh`, no network, a tracker with no CLI (Jira, Linear) — fall back in
this order. Both rungs quote a title someone actually stated; neither infers one from the
surrounding code or conversation:

1. The title as it was stated **in this session**, marked: `#123 — Add CSV export (unverified)`.
2. Nothing to fall back on: `#123 — title unresolved`.

An unresolved title does **not** by itself make the answer no. A missing `gh` is an environment
gap, not an undecided point, and a gate that answers no because of the tooling on the machine
stops being run. It changes the verdict only when the item's own disposition turns on what that
issue says — then it is `AMBIGUOUS` and belongs in a question, phrased as "I could not read
#123; is it the one covering X?".

### 7. Background processes

Two layers, both every run:

1. **This session's background tasks** — every `run_in_background` command and Monitor started
   this session, by you or a subagent, that has not reported completion.
2. **What the OS says** — run the helper:

   ```
   node <repo>/tools/stray-processes/check.mjs <work-tree>
   ```

   `<repo>` is the clone this skill is linked from: resolve it from **this file's real path**
   (`~/.claude/skills/are-we-done` is a link; its target's `../../tools/stray-processes/check.mjs`
   is the script), not from the working directory. Run it on its own, never in a pipeline: Git
   Bash can leave pipeline members parentless, which hides the session. It prints one line of JSON:
   - `session` — the Claude process PID, or `null` if it could not be found; then only orphans are
     detectable, and a `warning` field says so. Run it again once, unpiped, before trusting that.
   - `candidates` — processes the session's Bash/PowerShell tool shells started (`why: "session"`,
     with `shell` naming the tool shell at the root of the tree), and orphans whose parent is gone
     and whose command line or working directory is inside the work tree (`why: "orphan"`). The
     tool shell running the check is left out, and so are the session's MCP servers, which `self`
     reports instead.
   - `foreign` — inside the work tree but owned by something still alive outside the session: an
     editor, the user's own terminal, another Claude session or a viewer attached to one. Only
     roots are listed, each with a `kind` (`viewer`, `claude-session`, `shell`, `process`) and
     `under`, how many of its descendants also hold the tree; a background session's root also has its
     `bgId`. Never stopped.
   - `self` — this session: `holdsTree` when its own working directory, or an MCP server's, its
     console host's or its pty host's, is inside the work tree (`holders` lists them); `background`
     when its parent is another Claude process (a daemon or pty host); `root`, the PID whose tree
     ends it all (the pty host of a background session, else the session); `bgId`, a background
     session's id for `claude stop`. A session that holds the tree keeps the folder from
     being deleted until it ends; a background one keeps running after `/exit` closes its view.
   - `deletable` — false whenever the session was not found. Otherwise, on Windows, true only when
     no candidate, no foreign process and not the session itself holds the work tree. On macOS and Linux a working
     directory does not stop deletion, so there only candidates count. It is the only field that
     says whether the folder can be deleted now.

An orphan can be a whole Claude session: a `claude.exe --bg-pty-host` left running after its daemon
died, with its own Claude process and MCP servers under it. Its command line rarely names the work
tree, so only the working directory catches it. Kill it by the root PID, which takes the whole tree.
A background session whose parent is still alive is `foreign`, not an orphan; it may be in use.

`before: true` marks an orphan older than this session. An editor or terminal app launched from a
shell (`code .`) is parentless too, on every platform, so stop one of these only when it is plainly
leftover tooling — a Claude session, node, a test runner, a dev server — and name anything else.

Also, if `git config core.fsmonitor` is `true`, the fsmonitor daemon watches the tree and holds it
open; it counts as a candidate.

## Clean-up (section 3b)

Only on shape A or B. For each candidate, keep it only on evidence from the session record — the
user asked for it to stay up, or the session is still waiting on what it produces. Otherwise:

1. Stop the session's own background tasks with **TaskStop**, then run the check again so the
   list no longer holds them.
2. Kill the rest by the root of each tree — the `shell` PID for `session` candidates, the PID
   itself for orphans:

   ```
   node <repo>/tools/stray-processes/check.mjs <work-tree> --kill 4412,5120
   ```

   It kills whole trees (`taskkill /T /F` on Windows; SIGTERM then SIGKILL elsewhere), refuses
   any PID that is not a current candidate, and returns `killed`, `refused`, `failed`, and
   `remaining`.
3. `git fsmonitor--daemon stop` if the daemon was running.

4. **Run the check one last time**, as the last tool call before the output (after the kills, and
   after the answers to shape-B questions come back), and read `deletable`, `self`, `foreign` and
   `remaining` from that run only.

Anything in `failed` or `remaining`, anything kept, and, on Windows, anything `foreign` and the session
itself when `self.holdsTree` still blocks deleting the folder (macOS and Linux delete a folder that is a
process's working directory, so there only the first two block it); name each in the output with its PID and what it
is, so the user does not have to hunt for it. Name foreign roots, not their children, and give a
background session's `claude stop <bgId>`. For the session itself: a short clause for an interactive
one (`/exit`); a background one (`self.background`) stops itself, as below. Only `deletable: true`
lets the output say nothing about processes.

5. **A background session that holds the tree stops itself, last.** Never with `--kill` or
   `taskkill`: the Claude daemon restarts a background session whose process dies, in the same
   folder. After the final check, the last tool call is:

   ```
   node <repo>/tools/stray-processes/check.mjs <work-tree> --release-self 30
   ```

   It refuses unless this session is a background one that holds this tree, and otherwise starts a
   process outside the tree and the session (WMI on Windows, a detached `sh` elsewhere) that runs
   `claude stop <self.bgId>` 30 seconds later, after the reply is shown. It returns
   `releasing: {id, inSeconds}`. Never run it to test it: it stops the session that runs it.

## Chain offer

Docs, context and memory go stale between sessions and nobody notices, so a close is the moment to
offer the audits. Asked every time, the question gets clicked past; so it is asked only when an audit
is due, and otherwise one line says they were skipped and how to run them anyway.

**Members.** In order: `/docs-audit`, `/context-audit`, `/memory-audit`. A member is installed when
`~/.claude/skills/<name>` exists. Only installed members are offered or named; with none installed
there is no offer and no line. Without `/docs-audit` the chain starts at `/context-audit`.

**Due.** Each audit keeps its own clock:

```
node <repo>/tools/audit-runs/check.mjs get <work-tree>
```

`<repo>` resolves as for the stray-processes check. It prints `audits.docs`, `audits.context` and
`audits.memory`, each with `lastRun` (ISO time, or null for never) and `due`. Count only installed
members: `anyDue` also covers ones that are not installed.

- **An installed member is due:** ask. The question names each due audit and how long since it ran
  ("the docs audit has never run here; the memory audit last ran 34 days ago"). Options, in this
  order: **Run the chain (Recommended)**, **Memory only** (when `/memory-audit` is installed and is
  not the only member), **Not now**.
- **None is due:** do not ask. The last line of the output, after any clean-up, `Parked:` and update
  lines, says so, with how long since each installed member ran and its command:

  ```
  Audits: skipped, none due (context and memory last ran 20 days ago). To run one anyway: `/context-audit` or `/memory-audit`.
  ```

**Simple install.** `<CLAUDE_SKILLS_HOME or ~/.claude>/.claude-skills-install.json` holds
`{"track": "simple" | "advanced"}`; a missing file means advanced. On `simple`, this question, the
`Audits:` line, B's questions and C's blockers are worded for someone who does not read code.

**Sequence on shape A.**

1. Sweep, classify, verdict yes.
2. 3b clean-up of transient processes, always before the offer, so a user who walks away from the
   question still leaves no stray processes.
3. The due check, and the offer when an installed member is due.

On **Not now**, or when there was no offer: `/check-skill-updates` if installed, the final check, the
two-line output with any `Stopped:`/`Still running:` and update lines, plus the `Audits:` line when
none was due, then `--release-self` if due.

On **yes**:

1. Print the verdict line.
2. Run each chosen member in order with the **Skill** tool. Tell `/docs-audit` it runs inside the
   chain, and its scope: the whole repo only when its own clock is due, otherwise the docs this branch
   changed. On `simple` it covers only the person's own docs either way, and that run marks its
   clock. Inside the chain `/docs-audit` does not show its own end offer of the other two audits,
   since the chain already runs them. `/docs-audit` and `/context-audit` each commit their own repo
   edits; `/memory-audit`'s edits are outside git. Each member marks its own clock, batch applied or
   declined.
3. After the last member, run the gate once more from the sweep, with no offer and no `Audits:`
   line. That run takes the
   Not now path above (or B or C, if the audits left something open), and is the only one that does
   the final check and `--release-self`. When a whole-repo `/docs-audit` or a `/context-audit`
   committed, its closing output names the pull request it opened, by link. If one could not push
   or open its PR, that run is `unshipped` in this sweep (leg 3) and so an open point.

**The re-run rule.** It is about commits in this tree: a whole-repo `/docs-audit` or a
`/context-audit` commit in its own worktree does not reopen this tree's test state. A chain commit here whose paths are all docs, ADRs, READMEs or CLAUDE.md does not
reopen test or build state: nothing that runs has changed. Unless code reads one of them: a doc
in the scan's `readByCode`, or one carrying `docs-audit-reason: read by <file:line>`, reopens
test state. A commit that touched a code file (a repointed comment, say) does too, and the strict
floor applies as usual, which may give shape B.

**Shape B** uses the same offer or line after its answers, only when they all closed the session (none
is "do it now"), after 3b. On Not now, or with nothing due, it ends as shape B always does; on yes the dispositions take
the verdict line's place. **Shape C** never offers and never adds the line.

## Output templates

### Shape A — yes

```
Done — nothing undecided.

<One sentence naming what was completed, and what was parked.>
```

Two lines of text, one blank line between them. That is the whole output, apart from the clean-up
line below, the deferral block, an update line, and the `Audits:` line (*Chain offer*).

**The clean-up line.** When 3b stopped or kept something, or the final check's `deletable` is false
(then it is mandatory and names every holder); otherwise nothing.

```
Stopped: vite dev server, 2 idle bash shells, orphaned node (test runner). Still running: node 5120 (`npm run dev`, kept at your request) — it will block deleting the folder.
```

```
Still running: this session (background) — it stops itself in 30 s (`claude stop 09f115bf`); powershell 56420 (your terminal, open in the folder); claude 27512 (another background session in the folder: `claude stop 2eb5c37c`).
```

Resist every urge to add anything else: no bullet list of what was done, no "let me know if", no next steps, no caveat.
The brevity is the signal that the sweep came back clean; the named lines above do not change that.

**The deferral block.** When anything was parked, the two lines may be followed by a block the
user can lift straight out — nothing else. One line per deferred item: what it is, why it was
parked, and where it was parked to if that is known.

```
Parked:
- Swap the in-memory store for Redis — deferred to #88 — Swap the in-memory store.
- Retry budget on the webhook sender — no owner yet, raised twice this session.
```

If a parked item deserves a tracked issue and does not have one, say so in one line and name
`/raise-issue` as the way to file it — it turns the description into an issue in the team's own
vocabulary. Do not file it yourself: this skill writes nothing to a tracker, and a deferral the
user has not seen is not one they agreed to.

**"Nothing undecided", never "nothing outstanding".** A `DEFERRED` item is outstanding by any
ordinary reading; what the sweep established is that someone ruled on it. So the sentence carries
both halves in one breath — *Rate limiter shipped and tested; the Redis backend is parked to
#88 — Swap the in-memory store.* Anything parked gets named there or it is invisible, since
there is no third line to put it on.

No emoji, no status glyph. The verdict word carries it, and this collection's `/ttp` may well be
on in the same session.

### Shape B — ambiguous only

Go straight to the **AskUserQuestion** tool. One question per ambiguous item, at most four
(if more than four, ask about the four with the largest consequence and note the rest in one
line afterwards). Each question:

- `header`: 1–3 words naming the item.
- `question`: what is undecided and why it is undecided, in one sentence.
- Options: the real ones — **Do it now** / **Defer** / **Won't do** — kept to a few words each,
  with the consequence in the option's description rather than its label. Recommended option
  first, marked `(Recommended)`.

Nothing before the tool call except shape C, when there is a shape C. On its own, shape B opens
with the tool call and no preamble — do not narrate the questions in prose first. Mixed with
blockers, the blocker list comes first and the questions follow it in the same turn; that list
is the only text allowed to precede them.

After the answers come back, state the resulting disposition in one line per item, then the
clean-up line if 3b did anything or the final check's `deletable` is false, and stop; acting on them
is a separate request.

### Shape C — blockers

```
Not done. <N> blocker(s):

- <What is broken> — `path/to/file.ts:42`. Blocks <what>.
- <What is broken> — relates to #123 — Exact issue title.
```

Flat, short, no softening. Lead with the defect, not with context.

Blockers only ever appear here, undecided items only ever appear as shape-B questions — never
both places. When a run has both, this list comes first and the questions follow it in the same
turn; do not restate the undecided items as bullets above the cards.

Do not append a plan, an offer to fix, or a summary of the session. The list is the message.
