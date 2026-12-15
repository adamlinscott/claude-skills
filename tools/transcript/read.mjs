#!/usr/bin/env node
// The part of this session's conversation that compaction took out of context, read back from
// the transcript Claude Code keeps on disk. Compaction summarises what the model sees; the
// JSONL under ~/.claude/projects/ still holds every message.
//
//   node read.mjs [session-id] [--all]
//
// First line: one line of JSON — {"file", "compactions", "messages"} or {"unknown": "<why>"}.
// Then the conversation up to the last compaction (--all: the whole
// session), one block per message:
//
//   #12 2026-12-15T10:02 USER: <typed text>
//   #13 2026-12-15T10:03 CLAUDE: <prose it wrote>
//   #14 2026-12-15T10:03 ASKED: <AskUserQuestion questions and options>
//   #15 2026-12-15T10:05 ANSWERED: <the tool result that came back>
//   ==== compacted here (auto, 230930 tokens) ====
//
// Tool calls and their output, system reminders, subagent turns and compaction summaries are
// left out: the promises and decisions live in what the user and Claude said to each other.
// Without a session id (argument, else CLAUDE_CODE_SESSION_ID) it takes the most recently written
// transcript for the working directory.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const projects = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude"), "projects");
const args = process.argv.slice(2);
const all = args.includes("--all");
const id = args.find((a) => !a.startsWith("--")) ?? process.env.CLAUDE_CODE_SESSION_ID;

function findTranscript() {
  if (/^[0-9a-f-]{36}$/i.test(id ?? "") && fs.existsSync(projects)) {
    for (const dir of fs.readdirSync(projects)) {
      const file = path.join(projects, dir, `${id}.jsonl`);
      if (fs.existsSync(file)) return file;
    }
  }
  const dir = path.join(projects, process.cwd().replace(/[^a-zA-Z0-9]/g, "-"));
  if (!fs.existsSync(dir)) return null;
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith(".jsonl"))
    .map((f) => path.join(dir, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] ?? null;
}

const file = findTranscript();
if (!file) {
  console.log(JSON.stringify({ unknown: "no transcript found" }));
  process.exit(0);
}

const entries = fs.readFileSync(file, "utf8").split("\n").flatMap((line) => {
  try { return [JSON.parse(line)]; } catch { return []; }
});

const clean = (text) => text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").trim();
const textOf = (content) => typeof content === "string" ? content
  : Array.isArray(content) ? content.map((c) => typeof c === "string" ? c : c.text ?? "").join("\n") : "";

const asked = new Set();
const lines = [];
let compactions = 0;
let lastBoundary = -1;
let messages = 0;

for (const e of entries) {
  if (e.isSidechain || e.isMeta) continue;
  const when = (e.timestamp ?? "").slice(0, 16);

  if (e.type === "system" && e.subtype === "compact_boundary") {
    compactions++;
    const m = e.compactMetadata ?? {};
    lines.push(`==== compacted here (${m.trigger ?? "unknown"}, ${m.preTokens ?? "?"} tokens) ====`);
    lastBoundary = lines.length;
    continue;
  }
  if (e.isCompactSummary) continue;

  const content = e.message?.content;
  const push = (who, text) => {
    text = clean(text);
    if (text) lines.push(`#${++messages} ${when} ${who}: ${text}`);
  };

  if (e.type === "user") {
    if (typeof content === "string") { push("USER", content); continue; }
    for (const c of content ?? []) {
      if (c.type === "text") push("USER", c.text);
      else if (c.type === "tool_result" && asked.has(c.tool_use_id)) push("ANSWERED", textOf(c.content));
    }
  } else if (e.type === "assistant") {
    for (const c of content ?? []) {
      if (c.type === "text") push("CLAUDE", c.text);
      else if (c.type === "tool_use" && c.name === "AskUserQuestion") {
        asked.add(c.id);
        const qs = (c.input?.questions ?? []).map((q) =>
          `${q.question} [${(q.options ?? []).map((o) => o.label).join(" | ")}]`);
        push("ASKED", qs.join("\n"));
      }
    }
  }
}

console.log(JSON.stringify({ file, compactions, messages }));
const out = all ? lines : lines.slice(0, Math.max(lastBoundary, 0));
if (out.length) console.log(out.join("\n"));
