#!/usr/bin/env node
/**
 * Proves leftovers.mjs sorts earlier audit branches into the right state.
 *
 *     node tools/audit-runs/verify-leftovers.mjs
 *
 * Works in throwaway repos with a local bare remote, so gh can't find a pull request for any
 * branch: the PR states ("open", and "merged" by PR) are not covered here.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "leftovers.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "audit-leftovers-"));

let failures = 0;
let checks = 0;
function check(label, condition, detail = "") {
  checks++;
  if (condition) return;
  failures++;
  console.log(`  FAIL  ${label}${detail ? `\n        ${detail}` : ""}`);
}

const git = (cwd, ...args) =>
  execFileSync("git", ["-C", cwd, "-c", "user.email=verify@example.com", "-c", "user.name=verify", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
function run(repo) {
  try {
    return { code: 0, json: JSON.parse(execFileSync(process.execPath, [script, repo], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })) };
  } catch (err) {
    return { code: err.status, json: JSON.parse(err.stdout) };
  }
}
function commitOn(repo, branch, file) {
  git(repo, "switch", "-q", "-c", branch, "main");
  fs.writeFileSync(path.join(repo, file), file);
  git(repo, "add", file);
  git(repo, "commit", "-q", "-m", file);
  git(repo, "switch", "-q", "main");
}

const origin = path.join(tmp, "origin.git");
const repo = path.join(tmp, "repo");
git(tmp, "init", "-q", "--bare", "-b", "main", origin);
git(tmp, "clone", "-q", origin, repo);
git(repo, "commit", "-q", "--allow-empty", "-m", "init");
git(repo, "push", "-q", "origin", "main");
git(repo, "remote", "set-head", "origin", "main");

// Merged: its commit reached main on the remote.
commitOn(repo, "docs-audit/2026-12-01", "a.md");
git(repo, "merge", "-q", "--no-ff", "-m", "merge", "docs-audit/2026-12-01");
git(repo, "push", "-q", "origin", "main");
// Pushed, not merged, no PR the tool can see.
commitOn(repo, "context-audit/2026-12-03", "b.md");
git(repo, "push", "-q", "origin", "context-audit/2026-12-03");
// Never pushed, in a worktree beside the repo, with an uncommitted file.
commitOn(repo, "context-audit/2026-12-21", "c.md");
const wt = path.join(tmp, "repo-context-audit-2026-12-21");
git(repo, "worktree", "add", "-q", wt, "context-audit/2026-12-21");
fs.writeFileSync(path.join(wt, "loose.md"), "x");
// Not an audit branch: ignored.
commitOn(repo, "feature/x", "d.md");

console.log("\nLeftovers");
const { code, json } = run(repo);
const by = Object.fromEntries((json.runs ?? []).map((r) => [r.branch, r]));
check("exits 0", code === 0, JSON.stringify(json));
check("lists only the audit branches", json.runs?.length === 3, JSON.stringify(json.runs));
check("reads the default branch", json.defaultBranch === "origin/main", json.defaultBranch);
check("a branch in main is merged", by["docs-audit/2026-12-01"]?.state === "merged", JSON.stringify(by["docs-audit/2026-12-01"]));
const pushed = by["context-audit/2026-12-03"];
check("a pushed branch is pushed", pushed?.pushed === true, JSON.stringify(pushed));
check("without a PR it is pushed or unshipped, never merged or open", ["pushed", "unshipped"].includes(pushed?.state), pushed?.state);
const local = by["context-audit/2026-12-21"];
check("an unpushed branch is unshipped", local?.state === "unshipped" && local.pushed === false, JSON.stringify(local));
check("its worktree is found", local?.worktree && path.resolve(local.worktree) === fs.realpathSync(wt), local?.worktree);
check("its worktree is dirty", local?.dirty === true);
check("unshipped counts it", json.unshipped >= 1);

console.log("\nBad input");
check("a folder outside git is an error", run(tmp).code === 1);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${failures ? "FAIL" : "PASS"} — ${checks - failures}/${checks} checks passed`);
process.exitCode = failures ? 1 : 0;
