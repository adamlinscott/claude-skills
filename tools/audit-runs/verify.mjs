#!/usr/bin/env node
/**
 * Proves the audit clocks answer "is this audit due?" correctly.
 *
 *     node tools/audit-runs/verify.mjs
 *
 * Touches no real file. CLAUDE_SKILLS_HOME points check.mjs at a temp folder, and the repos are
 * throwaway ones made here. Old runs are written straight into the state file rather than by
 * faking the clock, so what is tested is the same code path a real eight-day gap takes.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "check.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "audit-runs-"));
const home = path.join(tmp, "home");
const statePath = path.join(home, ".claude-skills-audits.json");

let failures = 0;
let checks = 0;

function check(label, condition, detail = "") {
  checks++;
  if (condition) return;
  failures++;
  console.log(`  FAIL  ${label}${detail ? `\n        ${detail}` : ""}`);
}

function group(name) {
  console.log(`\n${name}`);
}

function run(...args) {
  try {
    const out = execFileSync(process.execPath, [script, ...args], {
      encoding: "utf8",
      env: { ...process.env, CLAUDE_SKILLS_HOME: home },
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, json: JSON.parse(out) };
  } catch (err) {
    return { code: err.status, json: JSON.parse(err.stdout) };
  }
}

const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const windowDays = JSON.parse(fs.readFileSync(new URL("./settings.json", import.meta.url), "utf8")).dueAfterDays;
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
const reset = () => fs.rmSync(statePath, { force: true });

const repo = path.join(tmp, "repo");
fs.mkdirSync(repo);
git(repo, "init", "-q");
git(repo, "-c", "user.email=verify@example.com", "-c", "user.name=verify", "commit", "-q", "--allow-empty", "-m", "init");
const key = run("get", repo).json.repo;

// ── A repo no audit has touched ────────────────────────────────────────────────────────────────
group("Never run");
{
  const { code, json } = run("get", repo);
  check("exits 0", code === 0);
  check("every audit is due", Object.values(json.audits).every((a) => a.due && a.lastRun === null), JSON.stringify(json));
  check("anyDue is true", json.anyDue === true);
  check("reports the window from settings.json", json.dueAfterDays === windowDays);
}

// ── A run just finished ─────────────────────────────────────────────────────────────────────────
group("Mark, then get");
{
  reset();
  const marked = run("mark", "context", repo);
  check("mark names the audit", marked.json.marked === "context", JSON.stringify(marked.json));
  check("mark returns an ISO time", !Number.isNaN(Date.parse(marked.json.at)));
  check("the state file is under CLAUDE_SKILLS_HOME", fs.existsSync(statePath));

  const { json } = run("get", repo);
  check("context is no longer due", json.audits.context.due === false && json.audits.context.lastRun === marked.json.at);
  check("marking context leaves docs due", json.audits.docs.due === true);
  check("marking context leaves memory due", json.audits.memory.due === true);
  check("anyDue stays true while one is due", json.anyDue === true);

  run("mark", "docs", repo);
  run("mark", "memory", repo);
  check("anyDue is false once all three ran", run("get", repo).json.anyDue === false);
}

// ── Age of the last run ─────────────────────────────────────────────────────────────────────────
group("Age");
{
  fs.writeFileSync(statePath, JSON.stringify({ [key]: { docs: daysAgo(windowDays - 1), context: daysAgo(windowDays + 1) } }));
  const { json } = run("get", repo);
  check("a run just inside the window is not due", json.audits.docs.due === false, JSON.stringify(json.audits.docs));
  check("a run just past the window is due", json.audits.context.due === true, JSON.stringify(json.audits.context));
  check("an audit with no entry is still due", json.audits.memory.due === true);
}

// ── Worktrees share one clock ───────────────────────────────────────────────────────────────────
group("Worktree folding");
{
  reset();
  const wt = path.join(tmp, "wt");
  git(repo, "worktree", "add", "-q", "--detach", wt);
  const fromWorktree = run("get", wt).json;
  check("the worktree resolves to the main checkout", fromWorktree.repo === key, `${fromWorktree.repo} vs ${key}`);

  run("mark", "docs", wt);
  const fromMain = run("get", repo).json;
  check("a run marked in the worktree is seen from the main checkout", fromMain.audits.docs.due === false, JSON.stringify(fromMain.audits));
  check("only one repo entry was written", Object.keys(JSON.parse(fs.readFileSync(statePath, "utf8"))).length === 1);
}

// ── Damaged state ───────────────────────────────────────────────────────────────────────────────
group("Corrupt state file");
{
  fs.writeFileSync(statePath, "{ this is not json");
  const got = run("get", repo);
  check("get still answers", got.code === 0 && got.json.anyDue === true, JSON.stringify(got.json));
  const marked = run("mark", "memory", repo);
  check("mark still records", marked.code === 0);
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(statePath, "utf8"));
  } catch {
    /* checked below */
  }
  check("mark rewrites the file as valid JSON", parsed?.[key]?.memory === marked.json.at);
}

// ── Bad input ───────────────────────────────────────────────────────────────────────────────────
group("Bad input");
{
  const bad = run("mark", "everything", repo);
  check("an unknown audit exits 1 with an error", bad.code === 1 && typeof bad.json.error === "string", JSON.stringify(bad.json));
  const notRepo = run("get", home);
  check("a folder outside git exits 1 with an error", notRepo.code === 1 && typeof notRepo.json.error === "string");
}

try {
  fs.rmSync(tmp, { recursive: true, force: true });
} catch {
  /* a temp folder left behind is harmless */
}

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${checks - failures}/${checks} checks passed\n`);
process.exit(failures === 0 ? 0 : 1);
