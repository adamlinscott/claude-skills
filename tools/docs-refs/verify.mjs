#!/usr/bin/env node
/**
 * Proves that tools/docs-refs/check.mjs reports what a docs audit relies on.
 *
 *     node tools/docs-refs/verify.mjs
 *
 * Touches no real repo. Every case runs the script against a throwaway git repo under the system
 * temp folder, removed at the end. The property under test: a doc is only moved or deleted on this
 * script's word, so every reference, inbound link and code read it reports must be real, and the
 * split and read-back must lose nothing.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "check.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "docs-refs-verify-"));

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

function run(args) {
  try {
    return { code: 0, json: JSON.parse(execFileSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })) };
  } catch (err) {
    return { code: err.status, json: JSON.parse(err.stdout || "{}") };
  }
}

const repo = path.join(tmp, "repo");
const git = (...args) => execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const other = ["-c", "user.email=someone@else.test", "-c", "user.name=Someone Else"];
function write(rel, content) {
  const file = path.join(repo, ...rel.split("/"));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

const SECRET_VALUE = "hunter2-do-not-print";
const GH_TOKEN = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8";

fs.mkdirSync(repo);
execFileSync("git", ["init", "-q", "-b", "main", repo]);
git("config", "user.email", "me@here.test");
git("config", "user.name", "Me");
git("config", "core.autocrlf", "false");
git("config", "commit.gpgsign", "false");

write("src/app.ts", "export function loadConfig() {}\nexport const parse_input = 1;\nexport const Config = { load() {} };\nConfig.load();\nexport function doThing() {}\n");
write("src/feature.ts", "// Pricing follows ADR 0004.\nexport const x = 1;\n");
write("src/loader.mjs", 'import fs from "node:fs";\nconst text = fs.readFileSync(new URL("../docs/pricing.md", import.meta.url), "utf8");\n');
write(
  "docs/guide.md",
  [
    "# Guide",
    "[ok](./other.md) and [broken](missing.md) and [site](https://example.com/x.md)",
    "See `src/app.ts` and `src/nope.ts`.",
    "Call `loadConfig`, `parse_input`, `Config.load`, `doThing()` but not `missingThing`.",
    "Run with `--verbose`.",
    "```js",
    "const a = `fencedOnly`; [inside](nowhere.md)",
    "```",
    `The password=${SECRET_VALUE} and ${GH_TOKEN}.`,
    "Decided in ADR 0004 and ADR 0009.",
  ].join("\n") + "\n",
);
write("docs/other.md", "# Other\n");
write("docs/empty.md", "");
write("docs/page.html", Buffer.from([0x3c, 0x68, 0x00, 0x01, 0x02, 0xff, 0x00, 0x3e]));
write("docs/crlf.md", "# CRLF\r\n\r\nBack to [guide](guide.md).\r\nCode in `src/app.ts`.\r\n");
write("docs/contracts/api.md", "Clients call `someContractSym` in `src/app.ts`.\n");
write("docs/adr/0004-pricing.md", "# 4. Pricing\n");
write("docs/pricing.md", "# Pricing\n");
write("docs/kept.md", "---\ntitle: Kept\ndocs-audit: keep\ndocs-audit-reason: legal asked for it\n---\n# Kept\n");
write("docs/kept.html", "<!-- docs-audit: keep — the rendered mock-up -->\n<p>hi</p>\n");
write("docs/site/docs.json", "{}\n");
write("docs/site/intro.md", "# Site page\n");
write("docs/vp/.vitepress/config.ts", "export default {};\n");
write("docs/vp/page.md", "# VitePress page\n");
write("docs/sphinx/conf.py", 'project = "x"\n');
write("docs/sphinx/index.md", "# Sphinx page\n");
write("docs/book/book.toml", "[book]\n");
write("docs/book/src/ch1.md", "# Chapter\n");
write("docs/mint/mint.json", "{}\n");
write("docs/mint/intro.md", "# Mintlify page\n");
write("README.md", "See [the guide](docs/guide.md).\n");
for (const f of ["CHANGELOG.md", "LICENSE.md", "CONTRIBUTING.md", "SECURITY.md"]) write(f, "# x\n");
write("CLAUDE.md", "Read `CONTEXT.md`.\n");
write("AGENTS.md", "# Agents\n");
write("pkg/CLAUDE.md", "# Nested\n");
write(
  "docs/secrets.md",
  [
    "DB_PASSWORD=hunter22x",
    "GITHUB_TOKEN=abcd1234efgh",
    "CLIENT_SECRET=zyx98765",
    "password: hunter22",
    "key " + "sk_live_" + "a1B2c3D4e5F6g7H8i9J0k1L2",
    "key " + "rk_test_" + "a1B2c3D4e5F6g7H8i9J0k1L2",
    "password: <your-password> and DB_PASSWORD=$DB_PASSWORD and token: ${TOKEN} and secret=***",
    "Tokens start with ghp_ and the Password: required.",
  ].join("\n") + "\n",
);
write("docs/plan.md", "# Plan\n");
write("docs/x.md", "# X\n");
write("notes/refs.txt", "See docs/x.mdx and myplan.md.\nRead plan.md.\n");
write("docs/mentions.md", "Thanks @alice, see #12 and acme/tools#7.\nMail bob@example.com about it.\nInline `@carol #13` here.\n```\n@dave #14\n```\n");
write("src/async.mjs", 'const t = await fs.promises.readFile("docs/async.md", "utf8");\n');
write("src/req.cjs", 'const cfg = require("../docs/req.md");\n');
write("src/join.mjs", 'const p = path.join(root, "docs", "joined.md");\n');
write("src/comment.mjs", "// readFile below follows docs/commented.md\nexport const y = 1;\n");
for (const f of ["async", "req", "joined", "commented"]) write(`docs/${f}.md`, "# x\n");
write("docs/huge.md", "x".repeat(5 * 1024 * 1024 + 1));
for (const f of ["CODE_OF_CONDUCT.md", "README.de.md", "GEMINI.md", "CLAUDE.local.md"]) write(f, "# x\n");
write("CONTEXT.md", "# Glossary\n");
write("NOTES.md", "# Notes\n");
git("add", "-A");
git(...other, "commit", "-q", "-m", "base");

// A feature branch: one doc of mine, one of someone else's, one uncommitted change.
git("checkout", "-q", "-b", "feature");
write("docs/guide.md", fs.readFileSync(path.join(repo, "docs", "guide.md"), "utf8") + "More.\n");
git("commit", "-q", "-am", "mine");
write("docs/new.md", "# New\n[other](other.md)\n");
git("add", "docs/new.md");
git(...other, "commit", "-q", "-m", "theirs");
write("NOTES.md", "# Notes\nEdited.\n");

const whole = run(["scan", repo]);
const docs = new Map((whole.json.docs ?? []).map((d) => [d.path, d]));
const doc = (p) => docs.get(p) ?? { refs: [], inbound: [], readByCode: [], secrets: [] };
const ref = (p, text) => doc(p).refs.find((r) => r.text === text);

group("scan: the doc set");
{
  check("scan exits 0 with one JSON object", whole.code === 0 && !whole.json.error, JSON.stringify(whole.json.error));
  for (const p of ["docs/guide.md", "docs/contracts/api.md", "CONTEXT.md", "NOTES.md", "docs/kept.html"]) check(`${p} is a doc`, docs.has(p));
  for (const p of ["README.md", "CHANGELOG.md", "LICENSE.md", "CONTRIBUTING.md", "SECURITY.md", "CLAUDE.md", "AGENTS.md"]) {
    check(`${p} is excluded`, !docs.has(p));
  }
  check("a docs-site tree is excluded, older mint.json too", !docs.has("docs/site/intro.md") && !docs.has("docs/mint/intro.md"));
  check(
    "VitePress, Sphinx and mdBook trees are excluded",
    !docs.has("docs/vp/page.md") && !docs.has("docs/sphinx/index.md") && !docs.has("docs/book/src/ch1.md"),
  );
  const instr = (whole.json.instructionFiles ?? []).map((d) => d.path);
  check(
    "CODE_OF_CONDUCT and README.* are excluded; GEMINI.md and CLAUDE.local.md are instruction files",
    ["CODE_OF_CONDUCT.md", "README.de.md", "GEMINI.md", "CLAUDE.local.md"].every((p) => !docs.has(p)) && ["GEMINI.md", "CLAUDE.local.md"].every((p) => instr.includes(p)),
    instr.join(", "),
  );
  check("instruction files at any depth", ["AGENTS.md", "CLAUDE.md", "pkg/CLAUDE.md"].every((p) => instr.includes(p)), instr.join(", "));
  check("totals count the docs", whole.json.totals?.files === docs.size);
  check("tokens are bytes/4", doc("docs/guide.md").tokens === Math.round(doc("docs/guide.md").bytes / 4));
}

group("scan: references");
{
  check("a valid link resolves", ref("docs/guide.md", "./other.md")?.resolves === true);
  check("a broken link does not", ref("docs/guide.md", "missing.md")?.resolves === false);
  check("external links are not refs", !ref("docs/guide.md", "https://example.com/x.md"));
  check("a backticked path resolves", ref("docs/guide.md", "src/app.ts")?.resolves === true);
  check("a broken backticked path does not", ref("docs/guide.md", "src/nope.ts")?.resolves === false);
  for (const s of ["loadConfig", "parse_input", "Config.load", "doThing()"]) check(`symbol ${s} resolves`, ref("docs/guide.md", s)?.resolves === true);
  check("a missing symbol is unresolved", ref("docs/guide.md", "missingThing")?.resolves === false);
  check("CLI flags are skipped", !ref("docs/guide.md", "--verbose"));
  check("spans and links in a fence are skipped", !ref("docs/guide.md", "fencedOnly") && !ref("docs/guide.md", "nowhere.md"));
  check("an ADR citation resolves", ref("docs/guide.md", "ADR 0004")?.resolves === true && ref("docs/guide.md", "ADR 0004")?.type === "adr");
  check("a missing ADR does not", ref("docs/guide.md", "ADR 0009")?.resolves === false);
  const contract = ref("docs/contracts/api.md", "someContractSym");
  check("docs/contracts is not symbol-checked", contract?.resolves === "unchecked", JSON.stringify(contract));
  check("docs/contracts paths are still checked", ref("docs/contracts/api.md", "src/app.ts")?.resolves === true);
  check("a CRLF doc keeps its line numbers", ref("docs/crlf.md", "guide.md")?.line === 3 && ref("docs/crlf.md", "src/app.ts")?.line === 4);
}

group("scan: odd files");
{
  check("an empty file is reported", doc("docs/empty.md").bytes === 0 && doc("docs/empty.md").refs.length === 0);
  const huge = doc("docs/huge.md");
  check("a doc over 5 MB says it was skipped", huge.skipped === "too large" && huge.bytes > 5 * 1024 * 1024 && !("readByCode" in huge), JSON.stringify({ ...huge, refs: undefined }));
  check("a binary .html is sized and not parsed", doc("docs/page.html").bytes === 8 && doc("docs/page.html").refs.length === 0);
}

group("scan: what points at a doc");
{
  check("a README link is inbound", doc("docs/guide.md").inbound.some((i) => i.from === "README.md" && i.via === "link"));
  check("a CRLF doc's link is inbound", doc("docs/guide.md").inbound.some((i) => i.from === "docs/crlf.md" && i.line === 3));
  check("readFileSync(new URL(...)) is read by code", doc("docs/pricing.md").readByCode.some((r) => r.from === "src/loader.mjs" && r.line === 2));
  const reads = (p, from) => doc(p).readByCode.some((r) => r.from === from && r.line === 1);
  check("an async readFile, a require and a path.join string are read by code", reads("docs/async.md", "src/async.mjs") && reads("docs/req.md", "src/req.cjs") && reads("docs/joined.md", "src/join.mjs"));
  const commented = doc("docs/commented.md");
  check("a path in a comment is inbound, not read by code", commented.inbound.some((i) => i.from === "src/comment.mjs") && commented.readByCode.length === 0, JSON.stringify(commented.readByCode));
  const adr = doc("docs/adr/0004-pricing.md").inbound;
  check("an ADR 0004 citation in a .ts file is inbound", adr.some((i) => i.from === "src/feature.ts" && i.via === "adr-number" && i.line === 1), JSON.stringify(adr));
  check("a backticked path in CLAUDE.md is inbound", doc("CONTEXT.md").inbound.some((i) => i.from === "CLAUDE.md"));
  check("docs/x.mdx is not a hit on docs/x.md", !doc("docs/x.md").inbound.some((i) => i.from === "notes/refs.txt"), JSON.stringify(doc("docs/x.md").inbound));
  const plan = doc("docs/plan.md").inbound.filter((i) => i.from === "notes/refs.txt");
  check("myplan.md is not a hit on plan.md; a sentence ending on plan.md is", plan.length === 1 && plan[0].line === 2, JSON.stringify(plan));
}

group("scan: mentions");
{
  const ms = doc("docs/mentions.md").mentions ?? [];
  const has = (kind, text) => ms.some((m) => m.kind === kind && m.text === text);
  check("@alice and #12 are reported, with the line", has("user", "@alice") && has("issue", "#12") && ms.every((m) => m.line === 1), JSON.stringify(ms));
  check("owner/repo#N is reported as one issue", has("issue", "acme/tools#7") && !has("issue", "#7"));
  check("mentions in a fence or inline code are not", !ms.some((m) => /@dave|#14|@carol|#13/.test(m.text)));
  check("an email address is not a mention", !ms.some((m) => m.text.includes("example")));
}

group("scan: secrets and keep markers");
{
  const kinds = doc("docs/guide.md").secrets.map((s) => s.kind);
  check("a password pair is flagged", kinds.includes("password-pair"), kinds.join(", "));
  check("a GitHub token is flagged", kinds.includes("github-token"));
  check("secrets carry the line", doc("docs/guide.md").secrets.every((s) => s.line === 9));
  const hits = doc("docs/secrets.md").secrets;
  const at = (line, kind) => hits.some((s) => s.line === line && s.kind === kind);
  check("DB_PASSWORD=, GITHUB_TOKEN= and CLIENT_SECRET= are flagged", at(1, "password-pair") && at(2, "token-pair") && at(3, "secret-pair"), JSON.stringify(hits));
  check("a YAML password: value is flagged", at(4, "password-pair"));
  check("Stripe sk_live_ and rk_test_ keys are flagged", at(5, "stripe-key") && at(6, "stripe-key"));
  check("placeholders and bare prose mentions are not", !hits.some((s) => s.line >= 7), JSON.stringify(hits));
  const raw = JSON.stringify(whole.json);
  check("no secret value appears in the output", !raw.includes(SECRET_VALUE) && !raw.includes(GH_TOKEN));
  check("a frontmatter keep marker is read", doc("docs/kept.md").frontmatterKeep?.reason === "legal asked for it");
  check("an html keep marker is read", doc("docs/kept.html").frontmatterKeep?.reason === "the rendered mock-up");
  check("an unmarked doc has none", doc("docs/other.md").frontmatterKeep === null);
  check("lastCommit has a sha and no remote", /^[0-9a-f]{40}$/.test(doc("docs/other.md").lastCommit?.sha ?? "") && doc("docs/other.md").lastCommit.onRemote === false);
}

group("scan: scopes");
{
  const branch = run(["scan", repo, "--scope", "branch", "--base", "main"]);
  const b = (branch.json.docs ?? []).map((d) => d.path);
  check("branch scope names its base", branch.json.scope === "branch" && branch.json.base === "main");
  for (const p of ["docs/guide.md", "docs/new.md", "NOTES.md"]) check(`branch scope has ${p}`, b.includes(p), b.join(", "));
  check("branch scope adds the docs they link to", b.includes("docs/other.md"));
  check("branch scope leaves the rest out", !b.includes("docs/pricing.md"));

  const mine = run(["scan", repo, "--scope", "mine"]);
  const m = (mine.json.docs ?? []).map((d) => d.path);
  check("mine scope has my commit and the uncommitted file", m.includes("docs/guide.md") && m.includes("NOTES.md"), m.join(", "));
  check("mine scope leaves out other authors' files", !m.includes("docs/new.md") && !m.includes("docs/other.md"));

  const bad = run(["scan", path.join(tmp, "not-a-repo")]);
  check("a bad repo gives {error} and exit 1", bad.code === 1 && typeof bad.json.error === "string");
}

group("parts");
{
  const html = path.join(tmp, "big.html");
  const lines = Array.from({ length: 40 }, (_, i) => `<p>line ${i} with \`\`\`\`\` ticks</p>`);
  fs.writeFileSync(html, lines.join("\r\n") + "\r\n");
  const header = path.join(tmp, "header.md");
  fs.writeFileSync(header, "Moved from docs/big.html.\n");
  const out = path.join(tmp, "parts");
  const res = run(["parts", html, "--header", header, "--limit", "300", "--out", out]);
  const texts = (res.json.parts ?? []).map((p) => fs.readFileSync(p, "utf8"));
  check("splits into several parts", texts.length > 1, JSON.stringify(res.json));
  check("every part is under the limit", res.json.chars?.every((n) => n <= 300) && texts.every((t, i) => t.length === res.json.chars[i]));
  check("the header is in the first part only", texts[0]?.startsWith("Moved from docs/big.html.") && texts.slice(1).every((t) => !t.includes("Moved from")));
  const fence = "``````";
  check("each part is fenced past the longest backtick run", texts.every((t) => t.includes(`${fence}html\n`) && t.trimEnd().endsWith(`\n${fence}`) && !t.includes("```````")));
  const body = texts.map((t, i) => (i === 0 ? t.slice(t.indexOf("\n\n") + 2) : t).slice(fence.length + 5).replace(/\n``````\n$/, ""));
  check("the parts rejoin to the doc exactly", body.join("\n") === lines.join("\n"));

  const md = path.join(tmp, "plain.md");
  fs.writeFileSync(md, "# Plain\nNo fence here.\n");
  const one = run(["parts", md, "--header", header, "--limit", "1000", "--out", path.join(tmp, "parts-md")]);
  const plain = fs.readFileSync(one.json.parts[0], "utf8");
  check("a markdown doc is one unfenced part", one.json.parts.length === 1 && !plain.includes("```") && plain.includes("# Plain\nNo fence here."));
}

group("same");
{
  const a = path.join(tmp, "a.md");
  const b = path.join(tmp, "b.md");
  fs.writeFileSync(a, "one  \r\ntwo\t\r\nthree\r\n\r\n");
  fs.writeFileSync(b, "one\ntwo\nthree\n");
  const s = run(["same", a, b]).json;
  check("CRLF and trailing spaces are ignored", s.same === true && s.firstDiffLine === null, JSON.stringify(s));
  fs.writeFileSync(b, "one\nTWO\nthree\n");
  const d = run(["same", a, b]).json;
  check("a changed line is found", d.same === false && d.firstDiffLine === 2, JSON.stringify(d));
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${checks - failures}/${checks} checks passed\n`);
process.exit(failures === 0 ? 0 : 1);
