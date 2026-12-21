#!/usr/bin/env node
// When did each audit last run on this repo, and is one due again?
//
// /are-we-done and /where-are-we ask `get` whether to offer the audit chain; each audit calls
// `mark` when it finishes a run, whether its batch was applied or declined. The skills own the
// wording; this owns the clock.
//
// Prints ONE line of JSON on stdout and nothing else. On error it prints {"error": "..."} and
// exits 1.
//
//   node check.mjs get <repo>
//   node check.mjs mark <docs|context|memory> <repo>

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

// How old an audit's last run may get before it counts as due again. Set in settings.json beside
// this file, so it can be tuned without touching the code.
const DUE_AFTER_DAYS = JSON.parse(
  fs.readFileSync(new URL("./settings.json", import.meta.url), "utf8"),
).dueAfterDays;

const AUDITS = ["docs", "context", "memory"];
// Beside CLAUDE.md, never inside the repo: a timestamp written there would dirty every tree the
// audits run in. CLAUDE_SKILLS_HOME exists so verify.mjs can point this at a temp folder.
const home = process.env.CLAUDE_SKILLS_HOME || path.join(os.homedir(), ".claude");
const statePath = path.join(home, ".claude-skills-audits.json");

function git(repo, args, timeout = 20000) {
  return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", timeout, stdio: ["ignore", "pipe", "pipe"] }).trim();
}

// A missing or corrupt file reads as "nothing has ever run", which makes every audit due. That is
// the safe direction: the worst it costs is one offer the user did not need.
function readState() {
  try {
    const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
    return state && typeof state === "object" && !Array.isArray(state) ? state : {};
  } catch {
    return {};
  }
}

function writeState(state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
}

// Keyed by the main checkout, so a run from any worktree counts for the whole repo. Lower-cased on
// Windows, where C:\Repo and c:\repo are the same folder.
function mainCheckout(repo) {
  const common = git(repo, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  const root = fs.realpathSync(path.dirname(path.resolve(common)));
  return process.platform === "win32" ? root.toLowerCase() : root;
}

function say(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

const [command, ...rest] = process.argv.slice(2);

try {
  if (command === "get" && rest.length === 1) {
    const repo = mainCheckout(rest[0]);
    const runs = readState()[repo] ?? {};
    const audits = {};
    for (const name of AUDITS) {
      const lastRun = typeof runs[name] === "string" ? runs[name] : null;
      const at = lastRun ? Date.parse(lastRun) : NaN;
      const due = !Number.isFinite(at) || Date.now() - at > DUE_AFTER_DAYS * 24 * 60 * 60 * 1000;
      audits[name] = { lastRun, due };
    }
    say({ repo, dueAfterDays: DUE_AFTER_DAYS, audits, anyDue: AUDITS.some((n) => audits[n].due) });
  } else if (command === "mark" && rest.length === 2 && AUDITS.includes(rest[0])) {
    const [name, target] = rest;
    const repo = mainCheckout(target);
    const state = readState();
    const at = new Date().toISOString();
    const runs = state[repo] && typeof state[repo] === "object" ? state[repo] : {};
    state[repo] = { ...runs, [name]: at };
    writeState(state);
    say({ marked: name, at });
  } else {
    throw new Error(`usage: check.mjs get <repo> | check.mjs mark <${AUDITS.join("|")}> <repo>`);
  }
} catch (err) {
  say({ error: String(err.message || err).split("\n")[0] });
  process.exitCode = 1;
}
