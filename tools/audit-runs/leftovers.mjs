#!/usr/bin/env node
// What did earlier /docs-audit and /context-audit runs leave behind in this repo?
//
// Lists every local docs-audit/* and context-audit/* branch with its worktree, whether its commits
// are on the remote, its pull request, and whether it is merged. The audits call it before a run
// and /are-we-done calls it in its sweep; the skills decide what to do with each state. This
// removes nothing.
//
// Prints ONE line of JSON on stdout and nothing else. On error it prints {"error": "..."} and
// exits 1.
//
//   node leftovers.mjs <repo>
//
// state, per branch:
//   merged     its commits are in the default branch, or its PR was merged
//   open       pushed, with an open PR
//   pushed     pushed, but gh could not say whether it has a PR
//   unshipped  not pushed, or pushed with no open PR: the work has not shipped

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

function run(cmd, args, cwd, timeout = 20000) {
  return execFileSync(cmd, args, { cwd, encoding: "utf8", timeout, stdio: ["ignore", "pipe", "pipe"] }).trim();
}
const git = (repo, ...args) => run("git", ["-C", repo, ...args], repo);
function ok(fn) {
  try {
    return fn();
  } catch {
    return undefined;
  }
}
const isAncestor = (repo, a, b) => ok(() => (git(repo, "merge-base", "--is-ancestor", a, b), true)) ?? false;

function say(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

try {
  const [target] = process.argv.slice(2);
  if (!target || process.argv.length !== 3) throw new Error("usage: leftovers.mjs <repo>");
  const repo = path.resolve(target);
  git(repo, "rev-parse", "--git-dir");

  // Fresh remote state decides "merged" and "pushed". Offline still answers, from what is known.
  const hasOrigin = ok(() => git(repo, "remote", "get-url", "origin")) !== undefined;
  const fetched = hasOrigin && ok(() => (run("git", ["-C", repo, "fetch", "-q", "--prune", "origin"], repo, 60000), true)) === true;
  const defaultRef = ok(() => git(repo, "symbolic-ref", "--short", "refs/remotes/origin/HEAD")) ?? null;

  const worktrees = new Map();
  let current = null;
  for (const line of git(repo, "worktree", "list", "--porcelain").split("\n")) {
    if (line.startsWith("worktree ")) current = line.slice(9);
    else if (line.startsWith("branch refs/heads/")) worktrees.set(line.slice(18), current);
  }

  const branches = git(repo, "for-each-ref", "--format=%(refname:short)", "refs/heads/docs-audit/", "refs/heads/context-audit/")
    .split("\n")
    .filter(Boolean);

  let prChecked = true;
  const runs = branches.map((branch) => {
    const tip = git(repo, "rev-parse", branch);
    const remote = `refs/remotes/origin/${branch}`;
    const pushed = ok(() => git(repo, "rev-parse", "--verify", "-q", remote)) !== undefined && isAncestor(repo, tip, remote);

    let pr = null;
    const listed = ok(() =>
      JSON.parse(run("gh", ["pr", "list", "--head", branch, "--state", "all", "--json", "number,url,state", "--limit", "1"], repo)),
    );
    if (listed === undefined) prChecked = false;
    else if (listed.length) pr = { number: listed[0].number, url: listed[0].url, state: listed[0].state.toLowerCase() };

    const worktree = worktrees.get(branch) ?? null;
    const worktreeExists = worktree !== null && fs.existsSync(worktree);
    const dirty = worktreeExists ? git(worktree, "status", "--porcelain") !== "" : false;

    const merged = (defaultRef !== null && isAncestor(repo, tip, defaultRef)) || pr?.state === "merged";
    let state;
    if (merged) state = "merged";
    else if (pushed && pr?.state === "open") state = "open";
    else if (pushed && listed === undefined) state = "pushed";
    else state = "unshipped";

    return { branch, state, worktree, worktreeExists, dirty, pushed, pr };
  });

  say({ repo, defaultBranch: defaultRef, fetched, prChecked, runs, unshipped: runs.filter((r) => r.state === "unshipped").length });
} catch (err) {
  say({ error: String(err.message || err).split("\n")[0] });
  process.exitCode = 1;
}
