<div align="center">

# 🧩 claude-skills

[![Claude Code](https://shieldcn.dev/badge/Claude-Code-D97757.svg?logo=anthropic&variant=branded&size=xs&mode=light)](#-claude-skills)
[![MCP Ready](https://shieldcn.dev/badge/MCP-ready-111827.svg?logo=ri%3AVscMcp&variant=branded&size=xs&mode=light)](#-claude-skills)
[![Platform](https://shieldcn.dev/badge/runs_on-mac_linux_windows-3b82f6.svg?variant=branded&size=xs)](#%EF%B8%8F-install)

![Stars + License](https://shieldcn.dev/group/github/stars/adamlinscott/claude-skills+github/license/adamlinscott/claude-skills.svg?variant=branded&size=xs)

<hr>

</div>

Each skill lives under `skills/<name>/SKILL.md`, and each agent under `agents/<name>/<name>.md`.
These are the single source of truth: an install script links them into `~/.claude/skills/` and
`~/.claude/agents/` so Claude loads them in every session, on every machine.

## ✨ Latest update — agents, each on its own model and effort

Switching between Opus and Sonnet, or between high and medium effort, by hand as the work
changes is exactly the kind of thing nobody remembers to do. So the collection now ships
**agents**: separate Claudes your session hands one kind of job to, each pinned to the model and
effort that job deserves. Finding code runs on Haiku, routine edits on Sonnet, and building and
reviewing on Opus, with nobody touching `/model`.

- **New — five agents.** `scout`, `researcher`, `worker`, `worker-light` and `reviewer`. See
  [Agents](#-agents).
- **Updated — skills use them.** `/fresh-eyes` reviews on `reviewer`. `/build-it` maps the code
  with `scout` and builds with `worker`. `/raise-issue` and the two audits look things up with
  `scout`. `/ship-it` reads other people's unreleased commits with `reviewer`.
- **Updated — the installer** links the agents the same way it links skills, ticks the ones your
  skills need, and warns you if a setting would quietly override their tuning.
- **Earlier — recalibrated for Opus 5 and Fable 5.1.** That added `/build-it` and the
  `model-calibration` instructions, and retired `/goal-workflow` and `/assumption-inventory`.

Already installed? `git pull`, then re-run `node install.mjs` once to add the agents. After that,
`git pull` is the whole update: skills and agents are linked, not copied.

> [!TIP]
> **Not a developer? Start here → [SETUP-FOR-A-COLLEAGUE.md](SETUP-FOR-A-COLLEAGUE.md).** The honest answer is that you should ask a developer to set this up for you: it takes a terminal, two clones, and a paid Claude seat to get going. That page is the checklist for them to work through on your machine. It ends with the one thing you type: `/raise-issue`.

> [!NOTE]
> These work best **alongside** other skill collections. I run them next to [Matt Pocock's skills](https://github.com/mattpocock/skills) and [Garry Tan's gstack](https://github.com/garrytan/gstack) for in-depth planning; the skills here add lifecycle gates around them. The installer can run both of their installers for you — off unless you tick them.

## 🎯 What these are for

A skill is not a way to make the model cleverer. It is already cleverer than the instructions
most people have time to write, and every model release moves more of that work inside the model —
the patterns that used to need spelling out are now the default, and some of the spelling-out has
started to actively get in the way.

What has *not* moved inside the model is the two ends of the conversation:

- **Getting what only you know out of your head.** The model cannot read the ticket you did not
  write, the reason behind the decision, or the boundary you assumed was obvious. Most of these
  skills are shaped around asking the right small number of questions at the right moment —
  `/build-it` before the code, `/raise-issue` before a report reaches your team, `/are-we-done`
  before a session closes.
- **Giving it back in a form a human can act on.** A correct answer nobody finishes reading has
  not been delivered. Hence the length caps, the plain-English rules, the ban on showing raw
  diffs to someone who does not read code, and `/ttp`.

**The principle: let Claude do what it does best.** What this collection adds is a predictable, easy
way to work with it, without explaining the same task every time. So everything here has to be one
of these:

- **Instructions for a specific task**, such as the audit skills.
- **A way to control what work costs**, such as the agents, each on its own model and effort.
- **A technique asked for on purpose.** Claude might review its own work with a fresh agent;
  `/fresh-eyes` makes sure of it.
- **A fixed point in a workflow**, such as `/are-we-done`: Claude has full freedom to do the work,
  then a routine closes it the same way each time.
- **Something only you or your team can know**, such as the optional global instructions. These state
  preferences and team rules, never corrections to a model's habits, which go stale with the next
  release.

Anything that fits none of them is a candidate for retirement.

So the reliable ones here are less "Claude can now do X" and more "the prompt you would have
written, if you'd had twenty minutes and remembered everything". That is why so much of this
collection is questions and report formats rather than clever machinery — and it is the reason a
skill gets *retired* here when the model stops needing it.

## 🧭 A workflow to try

A good way to feel how these fit together, end to end. The planning step can be whatever
planning command, skill, or process you like; the rest are from this repo. Run them in
order — though most are useful on their own, too.

| Command | What it does in the flow |
|---|---|
| `/seatbelt` *(beta)* | **Set the permissions.** Once per repo, before anything else. Decides what Claude can do here without asking and what it can never do, so the rest of this flow can run on auto instead of stopping to ask you. Skip it and `/build-it` either interrupts constantly or runs with no brakes. |
| `/raise-issue` *(as needed)* | **Where the work comes from.** Whoever noticed the problem — usually not you — turns what they saw into an issue that names the actual code, so the plan below starts from something real instead of a forwarded message. |
| Any planning command, skill, or process | **Plan.** Start with a planning session — however you prefer to do it — and write the plan and any supporting docs to files. |
| `/ttp` | **Switch to implementation mode.** The decisions are made — turn on *To the Point* so replies lead with the substance and stay focused on shipping, not re-litigating. This is where it shines: mid-build, you want progress, not discussion. |
| `/build-it 412` | **Build.** Point it at the work — a ticket number, the plan file you just wrote, or nothing at all, in which case it takes the plan agreed above. It reads the source and the code, asks whatever neither of those answered — the *why*, above all — pins in writing which files will change and which will not, then builds to that. The scope note is a real file, so the review below has something concrete to check against. |
| `/fresh-eyes` | **Verify.** Confirm the build actually completed to spec, and surface any bugs or oversights that slipped in, via a blind reconciliation against the intent. |
| `/are-we-done` | **Close the loop.** Before you call it a session, confirm nothing is still undecided — no half-decided suggestion, no unanswered question, no marker the diff left behind. A clean sweep answers in one line, and asks about the audits only when one is due; otherwise it names the blockers or asks you about the open calls. |
| `/ship-it` | **Ship.** Take the verified work as far as the repo's `GIT_WORKFLOW.md` says shipping goes — a PR ready for review, a merge, or confirmed running in every environment up to production. The first run in a repo writes that file with `/setup-git-workflow`. If a production release would also carry unreleased work by other people, it names whose and asks first. |
| `/reground` | **Recover (as needed).** On longer follow-on sessions, if you start drifting from the main task, halt and re-anchor to codebase evidence before continuing. |
| `/where-are-we` | **Re-enter (as needed).** Mid-session or back on Monday, ask "where are we?" and get what is done and what is left. If you have been away, it first reminds you what the task is. |

> [!TIP]
> Most of these skills are useful standalone — you don't have to run the whole chain. Reach for `/build-it` whenever a ticket is ready, or `/fresh-eyes` after any finished diff.

## 🧰 Skills

### `/build-it`

A ticket is a compressed message. It records *what* somebody decided and almost never *why* —
because the why was obvious in the room, and the room is gone by the time anyone implements it.
Build straight from the ticket text and you are building from the compression artefact.

Point it at the work. A ticket number is the tidiest input — it reads the whole issue, body,
comments and linked tickets, because the comment that reversed the decision is rarely folded back
into the description — but a plan file, a description typed straight after the command, or nothing
at all (in which case it takes the plan agreed in the conversation above) all work the same way.
**No issue tracker is required.**

Then it reads the code those words actually name, and only then asks you anything — and only what
neither the source nor the code could answer. There is no question quota: a well-written ticket
often gets none, a one-line request earns as many as it genuinely takes. What is fixed is the
rule, not the number — never ask what you could have read.

If what you have handed it turns out to be **big and still foggy**, it says so rather than
building into the fog, and points at a planning pass first: `/wayfinder` when the decisions are
not made yet, `/grilling` when the idea needs stress-testing. That is a recommendation, not a
refusal — say build it anyway and it will.

Then it writes the scope down before it writes any code: what will change, and — the part that
earns the file — **what will not**, each with a line on why not and where it goes instead. Scope
does not creep because someone decides to expand it. It creeps because nobody wrote down where
the edge was, so every individual step past it looked like ordinary diligence. A written edge
turns those steps back into visible decisions. It goes to disk, so it survives compaction on a
long build and gives `/fresh-eyes` a concrete bar to check against rather than the implementer's
memory of intent.

Then it builds that, and stops — naming the next step rather than running it. `--scope-only` pins
the scope and writes no code. `--commit` turns on commits; without it, version control stays with
you.

**When to use:** something is ready to implement — most often a ticket you want a fresh session to
pick up, but equally the plan you just finished agreeing, or a change you can describe in a
sentence. It is the natural partner to whatever files your tickets — `/raise-issue` here, or Matt
Pocock's `/wayfinder` and `/to-tickets`.

### `/fresh-eyes`

A subagent with zero conversation history reads your finished diff blind; the main context
then reconciles that read against the work's actual intent — the divergence is the signal.
Report-only by default; `--fix` / `--iterate` apply changes.

**When to use:** work is complete and you want unbiased confirmation nothing was missed
before shipping.

### `/are-we-done`

A close-out gate, not a review. It asks one question — *can this session close?* — where done
means **nothing is still undecided**, not that everything is finished. An item parked with a
reason is closed; an item nobody ruled on is not, however small.

It sweeps the same seven sources every run: the todo list, the promises the session made to itself
("leaving that for now", questions you never answered), the state of the work tree, `TODO`
markers the diff itself introduced, whether tests actually ran *after* the last edit, every
issue or PR number mentioned — each resolved to its real title, never left as a bare `#123` — and
the background shells and processes the session (or its subagents) left running.
Then each hit lands in exactly one bucket: done, won't do, deferred, blocker, or undecided.

It is strict by default — a dirty tree and a suite not re-run since the last edit are open points
— but the floor lifts on evidence about how your project actually works: if CI runs the suite on
every push and this session pushed, testing was not left undecided. Where it sees a stable
pattern it can offer, once, to remember it for the project, so later sessions inherit the floor.
It never assumes; and if the session was compacted it says so rather than reporting a source it
can only half-read as clean.

A clean sweep gets two lines and no more, plus a paste-ready `Parked:` block if anything was
deferred, so the parking outlives the session that decided it (`/raise-issue` files whatever
deserves a tracked issue). Blockers get a flat list — what broke, where, what it blocks. Genuinely open calls come back as questions with real options — do it
now, defer, won't do — so the decision is yours to make rather than to approve. It fixes nothing and decides nothing for you, with one exception: when the answer is yes, or only open questions remain, it stops the leftover processes without asking, so the work tree folder can be deleted once the session closes. Anything kept, or held open by something outside the session, is named with its PID.

On a close it also looks at the audits: `/docs-audit`, `/context-audit` and `/memory-audit`,
whichever are installed. When one last ran more than 30 days ago in this repo, or never has, it asks
whether to run them as one chain, recommends yes, and says which are due (the 30 is set in
`tools/audit-runs/settings.json`). When none is due it doesn't ask: the last line says they were
skipped and gives the commands to run them anyway. The gate itself still edits nothing; each audit proposes its own
changes and waits for your yes. After the chain it sweeps once more, so the close-out reflects what
the audits committed.

**When to use:** the work looks finished and you are about to end the session, ship, or hand off.

### `/ship-it` (and `/ship-it-now`)

"Ship it" means different things on different teams: a PR marked ready for review, a merge to
`main`, or a release all the way to production. So the skill doesn't guess. It follows
`GIT_WORKFLOW.md` at the repo root: the repo's single source of truth for its branching strategy
and release process, written as plain lists and tables so a new developer and an agent read the
same thing. It says where a ship ends, which branches are protected and why, who reviews and who
may merge, what agents may do, and how each environment is deployed and verified. It grounds itself in the branches this session wrote and the PRs behind them
(including the closed-unmerged ones that look done and aren't), lands the work by the file's rules,
and verifies each environment against the deployed SHA rather than against the job going green.

The part that earns its keep is the ride-along check. On most repos a release carries everything
sitting unreleased on the target branch, which routinely includes work by other developers and
other agent sessions. Before production it works out what else is going out, summarises in a few
lines whose work it is and what it does, and asks. Merge conflicts are resolved at low effort and
in passing; it stops for a conflict only where the two sides genuinely want different behaviour,
or where resolving either way would quietly remove what the other side added.

`/ship-it-now` is the same skill with that one question turned off — it still prints who is
riding along, it just doesn't wait for you, and it needs `/ship-it` installed beside it. Both are
offered on the developer setup only — merging and deploying to production is not a thing to hand
someone who cannot judge what came back. Both take no arguments by default; an optional scope
override (`only staging`, `just the PR`) stops them earlier on the route.

Telling Claude to "ship it" starts `/ship-it` without the slash. Claude is told never to start it
just because the work looks finished. `/ship-it-now` runs only when you type it.

If the repo has no `GIT_WORKFLOW.md`, both run `/setup-git-workflow` first. It reads branch
protection, CI/CD workflows, deploy config, tags and recent PRs and commits, asks you whatever
those cannot settle (always including where a ship ends and whether an agent may merge or deploy),
and writes the file. Besides shipping it covers branch naming, commit format, hotfixes and
rollback, so other skills can read the same file rather than each needing their own. It leaves the
file uncommitted, because it is team policy and should go through review. Run it on its own to
set a repo up ahead of time, or to review the file later.

**When to use:** the work is done and verified and you want it live, not just merged.

### `/ttp` (To the Point — also `/to-the-point`)

Shapes only the prose you read: leads with the substance, keeps the default answer short, and
expands only when you ask. Leaves you in control — Claude settles small, reversible, or
already-decided points and proceeds, but routes high-impact calls (architectural, production,
project shape, which features get built) up to you, one question at a time. Your reasoning,
tool use, code, and plans are untouched — it compresses the report, never the work. Persists
until "stop ttp" or "normal mode".

No slash needed: a bare `ttp` or `to the point`, on its own or tacked onto the end of another
message, turns it on. Naming it is the trigger — a general "keep it short" is honoured for that
reply without switching the session into a mode you did not ask for.

Also shapes the sentences themselves — one idea per sentence, active voice, one word per concept,
no stacked nouns — borrowed from controlled-language practice, with precision ranked above
simplicity so a technical term is glossed, never downgraded.

**When to use:** a session has run long or vague — especially the tail of a planning
session — and you want replies that get to the point.

### `/seatbelt` (alias `/seatbelts`) — beta

A seatbelt doesn't limit how fast you drive. It's what lets you drive fast at all.

Writes a per-repo, per-person permission policy so you can hand Claude more autonomy, not less.
Two modes. **Developer**: a permissive default plus a thin deny-only brake, roughly ten readable
lines, no allowlist to maintain. **Vibe**: deny-by-default for someone who doesn't know git, so
code changes flow freely while merges, force-pushes, deploys, secret reads and spend are blocked
at the Claude layer, in plain English, with a next step every time.

Grounds itself in the repo's existing Claude settings, instructions, MCP servers and CI first,
then writes to gitignored local settings — so a technical and a non-technical person can share
one repo on different terms. Ships a tested `guard.mjs` hook that fails closed and checks it's
still alive at session start.

> [!IMPORTANT]
> Three skills here have side effects, and they are different in kind. `/seatbelt` **writes files** — settings and a hook, inside your repo, on your machine (`/setup-git-workflow` writes one too, `GIT_WORKFLOW.md`, and leaves it uncommitted). `/raise-issue` goes further and writes **outside** it, filing an issue your whole team can see. `/ship-it` goes furthest of all: it **merges and deploys**, as far as your repo's `GIT_WORKFLOW.md` says, which can be production. Everything else in this collection is read-only, apart from `/are-we-done` stopping the background processes a finished session left in its work tree. All three happen only after you confirm them — with the deliberate exception of `/ship-it-now`, which is that confirmation waived on purpose, by you, in the command you typed. `/seatbelt` stops Claude over-reaching; it is not a lock against a person who dismantles their own setup — and it says so, to your face, in the setup report.

**When to use:** setting a project up for AI-assisted development, handing a repo to a
non-technical builder, or any time you want to run auto mode without wondering what it might do.

### `/raise-issue` (alias `/report-issue`)

Takes the words a non-technical person actually uses — "the dashboard", "the thing that sends
the emails" — and resolves them to real code, building a **term map**: their word, the project's
word, and the `file:line` evidence for the match. Ambiguous terms are settled by asking what they
*saw*, never by showing them a symbol name. That map is what makes the resulting issue worth a
developer's time, because it arrives already pointing at the code.

The term map then does a second job: it is the duplicate key. A text search over issue titles
cannot tell that "the export button spins forever" and "my March invoice never downloaded" are
one bug. A shared code location can. No tracker's own dedupe can do this, because no tracker has
repo context at the moment the issue is being written. The duplicate check runs on every issue
and offers three outcomes — comment on the existing one, file a linked issue when two reports
touch the same area but may not share a cause, or file normally. It never merges silently.

The interview runs every time, however clear the request looked, in plain English and capped so
it does not turn into an interrogation. Before drafting, a triage gate asks whether this deserves
an issue at all, and it will say no: not a defect, already reported, not a code problem, or still
too thin to act on. It advises, never refuses — filing anyway is always one keystroke away.

> [!IMPORTANT]
> This is the one skill here Claude may offer **on its own**, without the command being typed — that is the only way it reaches someone who does not know it exists. Nothing is ever filed without an explicit yes to the finished issue.

**When to use:** something looks wrong and you want it in the team's tracker properly, written
in the codebase's own vocabulary. Off by default on the developer track; on for the
non-technical one. See [SETUP-FOR-A-COLLEAGUE.md](SETUP-FOR-A-COLLEAGUE.md) to set it up for
someone else.

### `/reground`

Halts a drifted agent and re-anchors it to actual codebase evidence, without a full
compaction.

**When to use:** the agent has gone off course, hallucinated files or APIs, or overbuilt.

### `/where-are-we`

What is done and what is left in this session. Typing "where are we" anywhere
in a message triggers it, no slash needed. It checks how long ago the last message was. Within
the last half hour, you get the two lists and nothing else. Longer than that, or if it cannot
tell, it first reminds you in a few sentences what the task is, and mentions anything that changed
in the repo while you were gone. It checks git and the files before it says anything is done.
When an audit is due, it ends with one line saying which and how to run it. Report only. Replaces `/brief-me`, which is deprecated.

**When to use:** mid-session to see how far along the work is, or on coming back to a session
you have lost the thread of.

### `/check-skill-updates` — beta

Skills are installed as links, not copies, so the collection updates the moment the clone they
point at does — and nothing tells you when that clone has fallen behind. This checks, and offers
to pull.

Deliberately quiet. It speaks only when there is actually an update: up to date, offline, or a
clone that is dirty or on a branch all produce silence rather than a status line nobody asked for.
It checks at most once a day, and once you have said no to a version it never raises that version
again. Other skills call it at a natural close — `/are-we-done` on a clean answer, `/ship-it` once
the release is verified, `/where-are-we` after time away — and never next to a blocker or a failed ship.

Beta while it is being lived with: left out of a normal install unless you tick it, and applied on
the guided setup only after being named and labelled beta in the summary.

**When to use:** directly, when you want to know if you are current; otherwise it finds you.

### `/docs-audit`

Agents trust a repo's docs over its code: given a stale doc and the code that contradicts it, they
follow the doc. Plans, research notes and code tours pile up in `docs/` and go stale the day the
work lands. This applies one test to every doc — *could an agent get this by reading the code?* If
yes, it goes. Plans and research move to your issue tracker **word for word**, read back before the
file is deleted. Decisions, the glossary, contracts and human runbooks stay;
an ADR that grew several decisions is split into one per decision. It proposes the whole batch,
asks only what depends on you, and commits once after your yes. A whole-repo sweep goes on its own
branch, opens a pull request and removes its worktree; on the Simple install it covers only the docs you wrote or changed.

Skills update on a pull, but a new one does not arrive that way: to add it to an existing install,
re-run the installer.

**When to use:** `/are-we-done` offers it; directly, when a repo's `docs/` has grown past what
anyone reads.

### `/context-audit`

Audits the context loaded into every session (every level of `CLAUDE.md`, agents, settings, and
memory where it conflicts) and finds bloat, broken pointers, security risks, and conflicts. It
proposes the fixes, asks only what depends on you, and applies them after one approval, backing up
any file git cannot restore first. It no longer asks for more docs: the code is the source of
truth, and `docs/` belongs to `/docs-audit`.

It also looks for **instructions that have aged badly** — lines written for an older model that
now cause the opposite of what they were for. Mandated self-verification, shouted `CRITICAL: you
MUST` emphasis, "if in doubt, use this tool", "only report high-severity issues", stale model
identifiers. These are invisible precisely because they used to work, and nobody goes back and
deletes them. It is careful to leave your actual safety gates alone: emphasis on something
irreversible is doing real work, and only emphasis on ordinary instructions gets flagged.

**When to use:** Claude underperforms in a repo, or the setup has grown messy.

### `/memory-audit`

Memories pile up faster than they are retired, and a stale one steers every session. This lists
only the memories that need cleaning, each with what to do and why, and counts the healthy ones in a
line. It asks only where the answer depends on you, then applies the batch after one approval,
backing up the memory folder first. Works from a worktree too.

**When to use:** you suspect memory has gone stale, or Claude keeps acting on something that is
no longer true.

### `/debrief` — beta

Reads back through your past Claude sessions to find the corrections you keep repeating, asks you
why each one mattered, and can write the answers up as project rules. Ships a companion MCP tool,
which the installer builds and connects for you when you tick it.

**When to use:** you notice you are correcting Claude the same way every week and want that turned
into something the project remembers.

## 🤖 Agents

An agent is a separate Claude that your session hands one kind of job to. It has its own
instructions, its own tools, and its own **model and effort level**. That last part is the point:
the job, not whatever your session happens to be set to, decides how much intelligence a step gets.

| Agent | Model · effort | Its job | Used by |
|---|---|---|---|
| `scout` | Haiku | Finds where things live in the code and returns file locations, each marked confirmed or likely. | `/build-it`, `/raise-issue`, `/memory-audit`, `/context-audit` |
| `researcher` | Sonnet · medium | Looks up facts outside your code (docs, API limits, versions) with links to its sources. | Claude, when a decision waits on an outside fact |
| `worker` | Opus · medium | Builds a change whose scope is already agreed, making the engineering calls inside it. | `/build-it`, `/fresh-eyes` fixes |
| `worker-light` | Sonnet · medium | Builds purely mechanical changes, and stops if a design decision turns up. | `/build-it`, when the scope note says `Mechanical: yes` |
| `reviewer` | Opus · medium | Reads finished work blind and reports what the code really does, what is missing, and where comments have gone stale. | `/fresh-eyes`, `/ship-it` |

**How work reaches them.** A skill names its agent in the step that needs it, so that step always
runs on the agent's model. Claude can also pick an agent on its own when one fits. If an agent is
not installed, the skill falls back to a general-purpose agent and says so. Opus runs at `medium`
because that is the default and the starting point Anthropic recommends for Opus 5.6. A level does
not mean the same amount of thinking on every model, so recheck it when the model changes.

**Tuning them for the team.** The model and effort live in each agent's own frontmatter, and
nowhere else. Change the line, push, and every teammate's `git pull` picks it up.

**Changing one for a single project.** Put a file with the same `name:` in that project's
`.claude/agents/`; a project agent wins over the installed one.

**What can quietly override them.** Two settings, measured on Claude Code 2.1.289:
`CLAUDE_CODE_EFFORT_LEVEL` replaces every agent's effort, and `CLAUDE_CODE_SUBAGENT_MODEL` replaces
every agent's model, but only together with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`. `--effort`,
`/effort` and `effortLevel` do not; an agent's own setting wins over all three. The installer
warns you about either one, and `/context-audit` names the agents each one overrides.

## ⚙️ Install

Requires [git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/). Clone, then run
the installer:

```sh
git clone https://github.com/adamlinscott/claude-skills.git
cd claude-skills
node install.mjs
```

It opens a wizard that explains itself: tick what you want, confirm, done. Nothing changes until
you confirm. Re-run it any time to change your answers or repair the links.

```sh
node install.mjs --help        # every option, changes nothing
node install.mjs --uninstall   # remove what it installed
```

Because the skills are linked rather than copied, editing one in this repo updates it live in
every Claude session. Commit and push to share the change.

**Staying up to date is `git pull`, not a re-install.** The links point at this clone, so pulling
updates every installed skill and agent at once; re-running the installer is for adding or removing them,
and never refreshes content because there is no copy to refresh. The one exception is the optional
instruction blocks, which really are copied into your global `CLAUDE.md` — `node install.mjs
--refresh` rewrites those and repairs any dangling link, without adding or removing anything.
`/check-skill-updates` does all of it for you, and tells you when there is something to pull.

#### Two conventions worth knowing

**Every skill here is tagged.** Each `SKILL.md` description starts with `[Adam's Skills]`, so when
you are scrolling a skill list in Claude — mixed in with gstack, Matt Pocock's, and whatever else
you have installed — you can see at a glance which collection a skill came from. It is a label
only; it changes nothing about when a skill triggers.

**Retired skills are not deleted.** A removed folder leaves anyone who already installed it
holding a command that has silently stopped existing, with no clue where it went. So a retired
skill stays in the repo, still works if you insist, and spends its retirement saying it is retired
and naming its replacement. `catalog/deprecated.txt` lists them; the installer marks them on the
checklist, offers once to remove any you still have, and never installs one on a new machine.

Two skills are retired so far, both superseded by `/build-it`. `/goal-workflow` gated on maximum
effort, mandated subagent fan-out and re-verified at every milestone — current models make all
three redundant or actively counterproductive, which is why it stopped performing well.
`/assumption-inventory` was the preflight that fed it: its six slots are now the four headings of
the scope note `/build-it` writes before any code, so running both filled the same form twice. Its
root-and-platform check and its cite-or-flag discipline moved across rather than being lost.

#### Simple or advanced

The first screen is the old Express-versus-Advanced fork every installer has had for thirty
years. It works because the audience is named in the option itself: people who customise their
machine pick Advanced because it says it is for them, and everyone else takes Simple.

| Install | Who it is for |
|---|---|
| **Advanced install** | Developers. Every skill, and you pick which ones from a checklist. This is the default answer. |
| **Simple install** | People who do not write code. A small set for describing problems, writing them up, finding your place again, and closing out — `/raise-issue`, `/ttp`, `/where-are-we`, `/are-we-done`, and the audits it offers (`/docs-audit`, `/context-audit`, `/memory-audit`) — plus the agents, and replies in non-technical language in every project on the machine. Nothing to choose. |

> [!WARNING]
> **Simple is not a smaller Advanced, and if you write code you do not want it.** It is a
> constrained mode: it already rewrites how Claude talks across every project on the machine, and
> it is where the guard rails go as they arrive — simplified language, and limits on what Claude
> may do without asking. That is right for someone who does not read code and wrong for you. The
> installer says so on the choosing screen and again on the Ready summary.

The screen names the developer skills Simple leaves out, so choosing it is a decision rather than
a shortcut, and the Ready summary lists every skill by name before anything is touched.

Skip the question with a flag:

```sh
node install.mjs --advanced   # every skill, via the checklist
node install.mjs --simple      # the non-technical install
```

The flag only seeds the answers. It never skips the Ready confirmation, it never installs a
third-party extra on its own, and a track default can only ever **add** to what you already have
— choosing a track cannot uninstall a skill you were using. Removing things stays with
`--uninstall`, which always shows you a list first, whatever `--for` says.

One question on the developer track is not about skills at all. `/ship-it` and `/ship-it-now`
finish by merging a pull request, and Claude Code stops to ask before every merge — it cannot tell
that you typed the command that authorises it. The installer offers to add a single rule,
`Bash(gh pr merge:*)`, to your global `~/.claude/settings.json` so those skills run start to
finish:

```sh
node install.mjs --allow-pr-merge      # answer it up front
node install.mjs --no-allow-pr-merge   # take the rule away again
```

It is off unless you ask for it, on every setup — no track turns it on, and `-y` alone will not.
It is only offered when a ship-it skill is going on the machine, never on the Simple install, and
`--uninstall` takes it away with everything else. Read the scope before you say yes: the rule is
a user-level one, so it applies in **every project on the machine and every session**, not only
while a ship-it skill is running. There is no conditional form. Merging still needs your push
rights on the remote, and a merge can be reverted, which is why this one is offerable where
force-push and delete are not.

Two more details worth knowing before you automate it. With no terminal to prompt in and no flag you
get the developer defaults, which now means *the skills that track defaults to* rather than
literally all of them — `/raise-issue` is off for developers, so it will not appear. And an
unattended run (`-y`, or no terminal) never switches on anything still in development, so the
`non-technical-language` replies — currently a beta feature — need either a real run you can watch or an
explicit `--beta`.

If you are running this on a colleague's machine, the installer is one step of about nine.
[SETUP-FOR-A-COLLEAGUE.md](SETUP-FOR-A-COLLEAGUE.md) is the rest.

### 📝 Global instructions

Alongside the skills, the installer offers optional instructions for your **global**
`~/.claude/CLAUDE.md` — the file Claude reads in every project. Off unless you tick them.

| Instruction | Status | What it does |
|---|---|---|
| `non-technical-language` | beta | For people who don't code; most developers won't want it. Replies use everyday language and few technical terms, and describe changes by their effect rather than how the code works. Applies to replies only, never code, commits, files or instructions to other agents. Was called `clear-responses`. |
| `docs-policy` | beta | When the code and a doc that describes it disagree, follow the code and name the stale doc; on a conflict with an ADR or contract, stop and ask. Plans, research and status go to the tracker, and the repo gets only what the code cannot show. Stops most of what `/docs-audit` clears from being written. |
| `model-calibration` | beta | A few working preferences: do what was asked and report extras instead of doing them, when to ask, say the plan first, lead with the outcome, write plainly. |

`non-technical-language` suits a hobbyist building with Claude, or non-technical colleagues who use it at
work. It simplifies the wording without turning replies into lessons. It is **not** `/ttp`, which makes
replies shorter for anyone, developers included.

`model-calibration` used to be about 135 lines of Anthropic's published prompt snippets. Most corrected
the habits of one older model, and newer models either no longer need them or are held back by them,
so only the preferences are left. If you have the old version, `node install.mjs --refresh` replaces it.

`docs-policy` is the cheap half of `/docs-audit`: it keeps new plans and code tours out of the
repo, so the audit has less to clear. Adding it means re-running the installer with beta ticked. A direct request still wins, so asking for a doc gets you one.

If you suspect a repo has accumulated the older kind, `/context-audit` now looks for exactly
that — see its *Prompting lines written for older models* check.

Each one is a file in `instructions/`, written into your `CLAUDE.md` between HTML-comment markers
— so re-running updates it **in place**, never duplicates it, and never touches a line you wrote
yourself. The installer removes the old region and writes the current one rather than trying to
merge, which is what makes running it twice identical to running it once. It backs the file up to
`CLAUDE.md.bak` immediately before any change, refuses to write at all if the edit does not settle
after one pass, and warns rather than guessing if it finds a half-deleted marker.

That logic is a pure string transform in `lib/claude-md.mjs`, and you can prove it yourself
without touching your real file:

```sh
node tools/instructions/verify.mjs
```

It runs the edit against in-memory fixtures — repeat runs, changed content, hand-edited blocks,
duplicated blocks, orphaned markers, CRLF files, and a file full of your own notes — and prints a
pass/fail count.

### Plugin install (scaffolded, not yet published)

`.claude-plugin/` contains marketplace and plugin manifests so this collection can one day be
installed from inside Claude Code with no terminal and no clone. Nothing is live until the
marketplace is published. See [PUBLISHING.md](PUBLISHING.md) for what the files do and how to
turn them on.

Worth being straight about how that relates to the track above. The `--simple` track is
a **handover tool**: it makes the job quick for a developer sitting at a colleague's machine, but
it still needs a terminal, git, Node, a paid Claude seat and two clones, so it does not reach a
non-technical person on its own. The plugin route is the self-serve fix — two lines pasted into a
session they are already in — and it is the one that deletes most of
[SETUP-FOR-A-COLLEAGUE.md](SETUP-FOR-A-COLLEAGUE.md). It is not published yet.

## 📄 License

[MIT](LICENSE). Free to use, modify, and share.
