#!/usr/bin/env node
// What do a repo's docs point at, what points at them, and what would be lost by moving them?
//
// The deterministic half of /docs-audit (and the pointer checks in /context-audit): sizes,
// references and whether they resolve, inbound links, code that reads a doc, ADR-number citations,
// secret-shaped strings, and the verbatim split and read-back used when a doc moves to the tracker.
// The skills own the judgement — whether a doc belongs in the repo at all.
//
// Prints ONE line of JSON on stdout and nothing else; on failure {"error": "..."} and exit 1.
//
//   node check.mjs scan <repo> [--scope whole|branch|mine] [--base <ref>]
//   node check.mjs parts <doc> --header <file> --limit <n> --out <dir>
//   node check.mjs same <posted> <original>
//
// An unresolved symbol is a weak signal (it may live in another repo), never proof a doc is stale.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const MAX_BYTES = 5 * 1024 * 1024;
const GIT_TIMEOUT_MS = 20000;
const DOC_EXT = new Set([".md", ".mdx", ".html"]);
const EXCLUDED_ROOT = new Set(["readme", "license", "changelog", "contributing", "security", "code_of_conduct"]);
const INSTRUCTION_NAMES = new Set(["CLAUDE.md", "AGENTS.md", "GEMINI.md", "CLAUDE.local.md"]);
// Mintlify (docs.json, older mint.json), MkDocs, Docusaurus, Jekyll (GitHub Pages), mdBook, Hugo, Astro.
// VitePress is found by its .vitepress/ folder and Sphinx by a conf.py inside a folder (a root conf.py
// is often something else).
const SITE_CONFIG =
  /^(docs\.json|mint\.json|mkdocs\.ya?ml|docusaurus\.config\.(js|mjs|cjs|ts)|_config\.ya?ml|book\.toml|hugo\.(toml|ya?ml|json)|astro\.config\.(js|mjs|cjs|ts))$/;
const FILE_EXT =
  /\.(md|mdx|html?|css|scss|js|mjs|cjs|jsx|ts|tsx|json|jsonc|ya?ml|toml|ini|cfg|conf|env|lock|txt|csv|xml|svg|png|jpe?g|gif|webp|pdf|py|rb|go|rs|java|kt|swift|c|h|cc|cpp|hpp|cs|php|dart|vue|svelte|sh|bash|ps1|psm1|bat|sql|prisma|graphql|proto|gradle|tf)$/i;
const NON_CODE_EXT = /\.(md|mdx|markdown|html?|txt|rst)$/i;
const CODE_SHAPES = [
  /^[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+$/, // snake_case
  /^[a-z][a-z0-9]*(?:[A-Z][a-z0-9]*)+$/, // camelCase
  /^[A-Z][A-Za-z0-9]*(?:\.[A-Za-z_$][\w$]*)+$/, // Pascal.Dotted
  /^[A-Za-z_$][\w$.]*\(\)$/, // call()
];
const READ_CALL = /\breadFile(?:Sync)?\b|\bimport\b|\brequire\s*\(|new URL|\bfetch\s*\(|\bopen\s*\(|\bread_text\b|\binclude_(?:str|bytes)!/;
// A string literal on one line: "...", '...' or `...`, with escapes.
const STRING_LIT = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
// A key, alone or at the end of a longer name (DB_PASSWORD, client_secret), then `=` or `:` and a
// value that is not a placeholder (<...>, $VAR, ${...}, ***). After a colon the value must hold a
// digit, or a symbol with a letter or digit after it, so prose such as "Password: required." is not a hit.
const VALUE = `["']?[^\\s"'\`<>\${}*]{4,}`;
const pair = (key) =>
  new RegExp(
    `(?<![A-Za-z0-9])${key}["']?\\s*(?:=\\s*|:\\s*(?=["']?[^\\s"'\`<>\${}*]*?(?:\\d|[^A-Za-z0-9\\s"'\`<>\${}*][A-Za-z0-9])))${VALUE}`,
    "i",
  );
const SECRETS = [
  ["github-token", /\bghp_[A-Za-z0-9]{20,}/],
  ["github-pat", /\bgithub_pat_[A-Za-z0-9_]{20,}/],
  ["sk-key", /\bsk-[A-Za-z0-9_-]{20,}/],
  ["stripe-key", /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/],
  ["aws-access-key", /\bAKIA[0-9A-Z]{16}\b/],
  ["private-key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["password-pair", pair("pass(?:word|wd)")],
  ["secret-pair", pair("secret")],
  ["token-pair", pair("token")],
  ["url-credentials", /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]+@/i],
];

const win = process.platform === "win32";
// Git Bash hands over /c/Users/...; path.resolve would turn that into C:\c\Users\...
const fromBash = (p) => (win ? p.replace(/^\/([a-zA-Z])(\/|$)/, "$1:/") : p);
const say = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");
const zlist = (s) => s.split("\0").filter(Boolean);
const normEol = (s) => s.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");

function git(repo, args, noMatchOk = false) {
  try {
    return execFileSync("git", ["-C", repo, "-c", "core.quotepath=off", ...args], {
      encoding: "utf8",
      timeout: GIT_TIMEOUT_MS,
      maxBuffer: 512 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    if (noMatchOk && err.status === 1) return "";
    throw err;
  }
}

// One git grep over a pattern file; returns [{from, line, match}].
function grepPatterns(top, patterns, flags, pathspec = []) {
  if (patterns.length === 0) return [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "docs-refs-"));
  const file = path.join(dir, "patterns.txt");
  try {
    fs.writeFileSync(file, [...new Set(patterns)].join("\n") + "\n");
    const out = git(top, ["grep", "-n", "-z", "-o", "-I", ...flags, "-f", file, ...(pathspec.length ? ["--", ...pathspec] : [])], true);
    return out
      .split("\n")
      .filter(Boolean)
      .map((row) => {
        const [from, line, match] = row.split("\0");
        return { from, line: Number(line), match };
      });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Links, backticked spans, ADR citations and GitHub mentions, skipping everything inside fenced
// code blocks. Mentions are also taken only outside inline code: neither notifies nor links.
function parseText(text) {
  const out = { links: [], spans: [], adrCites: [], mentions: [] };
  let fence = null;
  text.split("\n").forEach((raw, i) => {
    const line = i + 1;
    const f = raw.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && /^ {0,3}[`~]+\s*$/.test(raw)) fence = null;
      return;
    }
    if (f) {
      fence = f[1];
      return;
    }
    const rest = raw.replace(/(`+)(.+?)\1/g, (m, _ticks, body) => {
      out.spans.push({ text: body.trim(), line });
      return " ".repeat(m.length);
    });
    for (const m of rest.matchAll(/\]\(\s*<?([^)\s>]+)>?/g)) out.links.push({ target: m[1], line });
    for (const m of rest.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) out.links.push({ target: m[1], line });
    const def = rest.match(/^ {0,3}\[[^\]]+\]:\s*<?([^\s>]+)/);
    if (def) out.links.push({ target: def[1], line });
    for (const m of rest.matchAll(/\bADR[ -](\d{1,4})\b/gi)) out.adrCites.push({ text: m[0], num: Number(m[1]), line });
    const found = [];
    const noRepo = rest.replace(/(?<![\w./-])[A-Za-z0-9][\w.-]*\/[\w.-]+#\d+\b/g, (m, at) => {
      found.push({ at, kind: "issue", text: m });
      return " ".repeat(m.length);
    });
    for (const m of noRepo.matchAll(/(?<![\w&#/])#\d+\b/g)) found.push({ at: m.index, kind: "issue", text: m[0] });
    // The look-behind keeps email addresses and URL paths out.
    for (const m of noRepo.matchAll(/(?<![\w.+\/-])@[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9]))*/g)) found.push({ at: m.index, kind: "user", text: m[0] });
    found.sort((a, b) => a.at - b.at).forEach(({ kind, text: t }) => out.mentions.push({ line, kind, text: t }));
  });
  return out;
}

function classifySpan(s) {
  if (!s || /\s/.test(s) || s.startsWith("-") || s.startsWith("@") || s.includes("://")) return null;
  const p = s.replace(/:\d+(?:[-,]\d+)*$/, "");
  if (p.includes("/") || FILE_EXT.test(p) || /^\.[\w.-]+$/.test(p)) return { type: "path", value: p };
  if (CODE_SHAPES.some((r) => r.test(s))) return { type: "symbol", value: s.replace(/\(\)$/, "") };
  return null;
}

function scan(repoArg, scope, baseArg) {
  if (!repoArg) throw new Error("scan needs a repo path");
  if (!["whole", "branch", "mine"].includes(scope)) throw new Error(`unknown scope: ${scope}`);
  const top = path.resolve(git(path.resolve(fromBash(repoArg)), ["rev-parse", "--show-toplevel"]).trim());
  const abs = (rel) => path.join(top, ...rel.split("/"));
  const hasHead = git(top, ["rev-parse", "--verify", "--quiet", "HEAD"], true).trim() !== "";

  const tracked = zlist(git(top, ["ls-files", "-z"]));
  const untracked = zlist(git(top, ["ls-files", "-z", "--others", "--exclude-standard"]));
  const known = new Set([...tracked, ...untracked]);
  const dirs = new Set();
  for (const f of known) for (let d = path.posix.dirname(f); d !== "." && !dirs.has(d); d = path.posix.dirname(d)) dirs.add(d);
  const exists = (p) => known.has(p) || dirs.has(p);

  // A docs site is the product, not notes about it. A config at the root means docs/ is the site.
  const siteDirs = [];
  for (const f of tracked) {
    const dir = path.posix.dirname(f);
    const base = path.posix.basename(f);
    if (SITE_CONFIG.test(base) || (base === "conf.py" && dir !== ".")) siteDirs.push(dir === "." ? "docs" : dir);
    const vitepress = f.match(/^(?:(.+)\/)?\.vitepress\//);
    if (vitepress) siteDirs.push(vitepress[1] ?? "docs");
  }
  const isInstruction = (f) => INSTRUCTION_NAMES.has(path.posix.basename(f));
  const isDoc = (f) => {
    const ext = path.posix.extname(f).toLowerCase();
    if (!DOC_EXT.has(ext) || isInstruction(f) || siteDirs.some((d) => f.startsWith(d + "/"))) return false;
    if (f.startsWith("docs/")) return true;
    // Every README.* too: a translated README (README.de.md) is still the README.
    const name = path.posix.basename(f, path.posix.extname(f)).toLowerCase();
    return !f.includes("/") && ext !== ".html" && !EXCLUDED_ROOT.has(name) && !name.startsWith("readme.");
  };

  const parsed = new Map();
  const parse = (rel) => {
    if (!parsed.has(rel)) {
      let entry = { bytes: 0, text: null };
      try {
        const st = fs.statSync(abs(rel));
        entry.bytes = st.size;
        if (st.isFile() && st.size <= MAX_BYTES) {
          const buf = fs.readFileSync(abs(rel));
          if (!buf.includes(0)) entry.text = normEol(buf.toString("utf8"));
        }
      } catch {
        /* listed by git but gone from disk: nothing to read */
      }
      if (entry.text !== null) entry = { ...entry, ...parseText(entry.text) };
      parsed.set(rel, entry);
    }
    return parsed.get(rel);
  };
  const resolveLink = (from, target) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#") || target.startsWith("//")) return null;
    let t = target.split("#")[0].split("?")[0];
    if (!t) return null;
    try {
      t = decodeURIComponent(t);
    } catch {
      /* keep it as written */
    }
    const p = path.posix.normalize(t.startsWith("/") ? t.slice(1) : path.posix.join(path.posix.dirname(from), t)).replace(/\/$/, "");
    return p.startsWith("..") ? { outside: true } : { path: p };
  };

  // Which docs are in scope.
  let selected;
  let base = null;
  if (scope === "whole") {
    selected = new Set(tracked.filter(isDoc));
  } else {
    const uncommitted = [...(hasHead ? zlist(git(top, ["diff", "-z", "--name-only", "HEAD"])) : []), ...untracked];
    let changed = [];
    if (scope === "branch") {
      base = baseArg || defaultBranch(top);
      const mergeBase = git(top, ["merge-base", "HEAD", base]).trim();
      changed = zlist(git(top, ["diff", "-z", "--name-only", mergeBase, "HEAD"]));
    } else {
      const email = git(top, ["config", "user.email"], true).trim();
      if (email && hasHead) changed = zlist(git(top, ["log", "-z", "-F", `--author=${email}`, "--format=", "--name-only"]));
    }
    selected = new Set([...changed, ...uncommitted].filter((f) => known.has(f) && isDoc(f)));
    if (scope === "branch") {
      for (const rel of [...selected]) {
        for (const l of parse(rel).links ?? []) {
          const r = resolveLink(rel, l.target);
          if (r?.path && known.has(r.path) && isDoc(r.path)) selected.add(r.path);
        }
      }
    }
  }
  const docPaths = [...selected].sort();
  const instructionPaths = tracked.filter(isInstruction).sort();
  const outputPaths = [...docPaths, ...instructionPaths];

  // Symbols: one grep over the code, which here means every file outside docs/ that is not .md or .mdx.
  const adrNums = new Set(tracked.map((f) => f.match(/(?:^|\/)adr\/(\d+)[-_.]/i)?.[1]).filter(Boolean).map(Number));
  const symbolChecked = (rel) => !rel.startsWith("docs/contracts/");
  const symbols = [];
  for (const rel of outputPaths) {
    if (!symbolChecked(rel)) continue;
    for (const s of parse(rel).spans ?? []) {
      const c = classifySpan(s.text);
      if (c?.type === "symbol") symbols.push(c.value);
    }
  }
  const foundSymbols = new Set(
    grepPatterns(top, symbols, ["-w", "-F"], [".", ":(exclude,glob)**/*.md", ":(exclude,glob)**/*.mdx", ":(exclude)docs"]).map((h) => h.match),
  );

  // Inbound: markdown links from every tracked markdown/html file, then one grep for paths and names.
  const docs = new Map(outputPaths.map((rel) => [rel, { inbound: [], readByCode: [], seen: new Set() }]));
  const addInbound = (rel, from, line, via) => {
    const d = docs.get(rel);
    const key = `${from}:${line}`;
    if (!d || from === rel || d.seen.has(key)) return false;
    d.seen.add(key);
    d.inbound.push({ from, line, via });
    return true;
  };
  for (const from of tracked.filter((f) => DOC_EXT.has(path.posix.extname(f).toLowerCase()))) {
    for (const l of parse(from).links ?? []) {
      const r = resolveLink(from, l.target);
      if (r?.path) addInbound(r.path, from, l.line, "link");
    }
  }
  const nameCount = new Map();
  for (const name of tracked.map((f) => path.posix.basename(f))) nameCount.set(name, (nameCount.get(name) ?? 0) + 1);
  const byPattern = new Map();
  for (const rel of outputPaths) {
    byPattern.set(rel, { rel, via: "path" });
    const name = path.posix.basename(rel);
    if (nameCount.get(name) === 1 && name !== rel) byPattern.set(name, { rel, via: "name" });
  }
  const fileLines = new Map();
  const lineOf = (from, n) => {
    if (!fileLines.has(from)) {
      try {
        fileLines.set(from, normEol(fs.readFileSync(abs(from), "utf8")).split("\n"));
      } catch {
        fileLines.set(from, []);
      }
    }
    return fileLines.get(from).slice(Math.max(0, n - 3), n).join("\n");
  };
  // A hit inside a longer path or name (docs/x.mdx, myplan.md) is not a reference to this doc. A
  // `.` after it counts only when a name character follows, so a sentence can end on the path.
  const aloneIn = (text, match) => {
    for (let i = text.indexOf(match); i !== -1; i = text.indexOf(match, i + 1)) {
      if (!/[\w.-]/.test(text[i - 1] ?? "") && !/^(?:[\w-]|\.[\w-])/.test(text.slice(i + match.length))) return true;
    }
    return false;
  };
  const standsAlone = (from, n, match) => aloneIn(lineOf(from, n).split("\n").pop(), match);
  // The line up to its comment (//, /*, a # after a space, or a leading *), with strings kept whole.
  const codePart = (line) => {
    if (/^\s*\*/.test(line)) return "";
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"' || c === "'" || c === "`") {
        for (i++; i < line.length && line[i] !== c; i++) if (line[i] === "\\") i++;
      } else if ((c === "/" && (line[i + 1] === "/" || line[i + 1] === "*")) || (c === "#" && /^\s?$/.test(line[i - 1] ?? ""))) {
        return line.slice(0, i);
      }
    }
    return line;
  };
  // Code reads a doc when the doc's path or name sits in a string on the line, whatever the call
  // (path.join("docs", "x.md") included), or when a read call is in the three-line window.
  const readsDoc = (from, n, match) => {
    const code = codePart(lineOf(from, n).split("\n").pop());
    if (!aloneIn(code, match)) return false;
    return [...code.matchAll(STRING_LIT)].some((m) => aloneIn(m[0].slice(1, -1), match)) || READ_CALL.test(lineOf(from, n));
  };
  for (const hit of grepPatterns(top, [...byPattern.keys()], ["-F"])) {
    const target = byPattern.get(hit.match);
    if (!target || !standsAlone(hit.from, hit.line, hit.match) || !addInbound(target.rel, hit.from, hit.line, target.via)) continue;
    if (!NON_CODE_EXT.test(hit.from) && readsDoc(hit.from, hit.line, hit.match)) {
      docs.get(target.rel).readByCode.push({ from: hit.from, line: hit.line });
    }
  }
  const adrPatterns = new Map();
  for (const rel of outputPaths) {
    const n = rel.match(/(?:^|\/)adr\/(\d+)[-_.]/i)?.[1];
    if (n) for (const p of [`ADR ${n}`, `ADR-${n}`, `adr/${n}`]) adrPatterns.set(p.toLowerCase(), rel);
  }
  for (const hit of grepPatterns(top, [...adrPatterns.keys()], ["-i", "-w", "-F"])) {
    const rel = adrPatterns.get(hit.match.toLowerCase());
    if (rel) addInbound(rel, hit.from, hit.line, "adr-number");
  }

  // Remote branches that touched a file in history HEAD does not have.
  const branchFiles = [];
  if (hasHead) {
    for (const ref of git(top, ["for-each-ref", "--format=%(refname)", "refs/remotes"]).split("\n").filter((r) => r && !r.endsWith("/HEAD"))) {
      branchFiles.push([ref.replace(/^refs\/remotes\//, ""), new Set(zlist(git(top, ["log", "-z", "--format=", "--name-only", `HEAD..${ref}`])))]);
    }
  }
  const onRemote = new Map();
  const trackedSet = new Set(tracked);

  const describe = (rel) => {
    const p = parse(rel);
    const doc = { path: rel, bytes: p.bytes, tokens: Math.round(p.bytes / 4) };
    if (p.bytes > MAX_BYTES) return { ...doc, skipped: "too large" };
    const refs = [];
    if (p.text !== null) {
      for (const l of p.links) {
        const r = resolveLink(rel, l.target);
        if (r) refs.push({ text: l.target, line: l.line, type: "path", resolves: r.outside ? "unchecked" : exists(r.path) });
      }
      for (const s of p.spans) {
        const c = classifySpan(s.text);
        if (!c) continue;
        let resolves;
        if (c.type === "symbol") resolves = symbolChecked(rel) ? foundSymbols.has(c.value) : "unchecked";
        else if (/[*<>{}$~\\]/.test(c.value) || c.value.startsWith("/") || /^[A-Za-z]:/.test(c.value)) resolves = "unchecked";
        else {
          const rootRel = path.posix.normalize(c.value).replace(/\/$/, "");
          const docRel = path.posix.normalize(path.posix.join(path.posix.dirname(rel), c.value)).replace(/\/$/, "");
          resolves = exists(rootRel) || exists(docRel);
        }
        refs.push({ text: s.text, line: s.line, type: c.type, resolves });
      }
      for (const a of p.adrCites) refs.push({ text: a.text, line: a.line, type: "adr", resolves: adrNums.has(a.num) });
    }
    refs.sort((a, b) => a.line - b.line);

    const secrets = [];
    (p.text ?? "").split("\n").forEach((line, i) => {
      for (const [kind, re] of SECRETS) if (re.test(line)) secrets.push({ line: i + 1, kind });
    });

    let lastCommit = null;
    if (hasHead && trackedSet.has(rel)) {
      const sha = git(top, ["log", "-1", "--format=%H", "--", rel]).trim();
      if (sha) {
        if (!onRemote.has(sha)) onRemote.set(sha, git(top, ["branch", "-r", "--contains", sha]).trim() !== "");
        lastCommit = { sha, onRemote: onRemote.get(sha) };
      }
    }
    const { inbound, readByCode } = docs.get(rel);
    return {
      ...doc,
      frontmatterKeep: p.text === null ? null : keepMarker(rel, p.text),
      refs,
      inbound,
      readByCode,
      secrets,
      // An .html doc is filed inside a code fence (parts), where nothing notifies or links.
      mentions: /\.html?$/i.test(rel) ? [] : (p.mentions ?? []),
      lastCommit,
      otherBranches: branchFiles.filter(([, files]) => files.has(rel)).map(([name]) => name),
    };
  };

  const docsOut = docPaths.map(describe);
  const bytes = docsOut.reduce((n, d) => n + d.bytes, 0);
  return {
    repo: top,
    scope,
    base,
    totals: { files: docsOut.length, bytes, tokens: Math.round(bytes / 4) },
    docs: docsOut,
    instructionFiles: instructionPaths.map(describe),
  };
}

function defaultBranch(top) {
  const head = git(top, ["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"], true).trim();
  if (head) return head;
  for (const ref of ["origin/main", "origin/master", "main", "master"]) {
    if (git(top, ["rev-parse", "--verify", "--quiet", ref], true).trim()) return ref;
  }
  throw new Error("no default branch found; pass --base <ref>");
}

function keepMarker(rel, text) {
  if (rel.toLowerCase().endsWith(".html")) {
    const m = text.split("\n")[0].match(/^<!--\s*docs-audit:\s*keep\b\s*(?:[—–-]+\s*)?(.*?)\s*-->/);
    return m ? { reason: m[1] } : null;
  }
  const fm = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!fm || !/^docs-audit:\s*["']?keep["']?\s*$/m.test(fm[1])) return null;
  const reason = fm[1].match(/^docs-audit-reason:\s*(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, "$2") ?? "";
  return { reason };
}

function parts(docArg, opts) {
  const limit = Number(opts.limit);
  if (!docArg || !opts.header || !opts.out || !(limit > 0)) throw new Error("usage: parts <doc> --header <file> --limit <n> --out <dir>");
  const doc = normEol(fs.readFileSync(path.resolve(fromBash(docArg)), "utf8")).replace(/\n$/, "");
  const header = normEol(fs.readFileSync(path.resolve(fromBash(opts.header)), "utf8")).replace(/\n+$/, "");
  // An HTML doc is shown as source; the fence must outlast every backtick run inside it.
  const fence = /\.html?$/i.test(docArg) ? "`".repeat(Math.max(3, ...(doc.match(/`+/g) ?? []).map((r) => r.length + 1))) : null;
  const open = fence ? `${fence}html\n` : "";
  const close = fence ? `\n${fence}` : "";
  const start = (n) => (n === 0 ? `${header}\n\n` : "") + open;
  const fits = (s) => s.length + close.length + 1 <= limit;

  const chunks = [];
  let cur = null;
  doc.split("\n").forEach((line, i) => {
    if (cur !== null && fits(`${cur}\n${line}`)) {
      cur = `${cur}\n${line}`;
      return;
    }
    if (cur !== null) chunks.push(cur + close + "\n");
    cur = start(chunks.length) + line;
    if (!fits(cur)) throw new Error(`line ${i + 1} does not fit in a part of ${limit} characters`);
  });
  chunks.push(cur + close + "\n");

  const out = path.resolve(fromBash(opts.out));
  fs.mkdirSync(out, { recursive: true });
  const files = chunks.map((text, i) => {
    const file = path.join(out, `part-${i + 1}.md`);
    fs.writeFileSync(file, text);
    return file;
  });
  return { parts: files, chars: chunks.map((c) => c.length) };
}

function same(postedArg, originalArg) {
  if (!postedArg || !originalArg) throw new Error("usage: same <posted> <original>");
  const read = (p) => normEol(fs.readFileSync(path.resolve(fromBash(p)), "utf8")).replace(/[ \t]+$/gm, "").replace(/\n+$/, "").split("\n");
  const a = read(postedArg);
  const b = read(originalArg);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return { same: false, firstDiffLine: i + 1 };
  return { same: true, firstDiffLine: null };
}

const [command, ...rest] = process.argv.slice(2);
const positional = [];
const opts = {};
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith("--")) opts[rest[i].slice(2)] = rest[++i];
  else positional.push(rest[i]);
}
try {
  if (command === "scan") say(scan(positional[0], opts.scope ?? "whole", opts.base));
  else if (command === "parts") say(parts(positional[0], opts));
  else if (command === "same") say(same(positional[0], positional[1]));
  else throw new Error("usage: check.mjs scan|parts|same ...");
} catch (err) {
  say({ error: String(err.message || err).trim() });
  // Not process.exit: it can drop stdout still buffered for a pipe.
  process.exitCode = 1;
}
