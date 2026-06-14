// Shared helpers for the Priors Persona Gate hooks.
// All functions fail soft: on any unexpected condition they prefer "do nothing"
// so the gate can never hard-lock a Claude Code session.

import { existsSync, readFileSync } from "node:fs";
import { resolve, parse as parsePath, join } from "node:path";

/** Read the entire hook payload from stdin and parse it as JSON. */
export async function readStdinJson() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

/** The customer segment the agent must consult (falls back to a readable label). */
export function personaSegment() {
  const s = (process.env.PRIORS_PERSONA_SEGMENT || "").trim();
  return s || "your target customer segment";
}

/**
 * Decide whether enforcement applies for the given working directory.
 *
 * Enforced when EITHER:
 *   - cwd is at/under one of the `;`-separated prefixes in PRIORS_ENFORCE_PATHS, OR
 *   - a `.priors-gate` marker file exists in cwd or any ancestor directory.
 *
 * If PRIORS_ENFORCE_PATHS is unset/empty AND no marker is found, enforcement is OFF.
 */
export function isEnforced(cwd) {
  if (!cwd) return false;
  const here = norm(cwd);

  const raw = (process.env.PRIORS_ENFORCE_PATHS || "").trim();
  if (raw) {
    for (const part of raw.split(";")) {
      const prefix = norm(part.trim());
      if (prefix && (here === prefix || here.startsWith(prefix + "/"))) return true;
    }
  }

  return hasMarker(cwd);
}

function hasMarker(startDir) {
  try {
    let dir = resolve(startDir);
    // Walk up to the filesystem root looking for the opt-in marker.
    for (;;) {
      if (existsSync(join(dir, ".priors-gate"))) return true;
      const parent = parsePath(dir).dir;
      if (!parent || parent === dir) return false;
      dir = parent;
    }
  } catch {
    return false;
  }
}

function norm(p) {
  // Case/slash-insensitive comparison (Windows-friendly), no trailing slash.
  return resolve(p).replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

/**
 * Parse a transcript JSONL file and return the list of tool names invoked by the
 * assistant SINCE the most recent real user message (a user turn whose content is
 * not purely a tool_result). Returns [] on any read/parse problem (fail soft).
 */
export function toolNamesSinceLastUserTurn(transcriptPath) {
  try {
    if (!transcriptPath || !existsSync(transcriptPath)) return [];
    const lines = readFileSync(transcriptPath, "utf8").split(/\r?\n/);

    const events = [];
    for (const line of lines) {
      const t = line.trim();
      if (!t) continue;
      try {
        events.push(JSON.parse(t));
      } catch {
        // Skip malformed lines rather than aborting the whole parse.
      }
    }

    // Find the index of the last genuine user message.
    let start = 0;
    for (let i = events.length - 1; i >= 0; i--) {
      if (isRealUserMessage(events[i])) {
        start = i;
        break;
      }
    }

    const names = [];
    for (let i = start; i < events.length; i++) {
      collectToolNames(events[i], names);
    }
    return names;
  } catch {
    return [];
  }
}

function isRealUserMessage(event) {
  const msg = event?.message ?? event;
  const role = msg?.role ?? event?.role;
  if (role !== "user" && event?.type !== "user") return false;

  const content = msg?.content;
  // A user turn that is ONLY tool_result blocks is a tool return, not a new ask.
  if (Array.isArray(content)) {
    const hasText = content.some(
      (b) => b && (b.type === "text" || typeof b === "string" || b.type === "image"),
    );
    const onlyToolResults = content.every((b) => b && b.type === "tool_result");
    if (onlyToolResults && !hasText) return false;
  }
  return true;
}

/** Pull every tool_use name out of an arbitrary transcript event into `out`. */
function collectToolNames(event, out) {
  // Common Claude Code shape: { type:"assistant", message:{ content:[ {type:"tool_use", name} ] } }
  const msg = event?.message ?? event;
  const content = msg?.content;
  if (Array.isArray(content)) {
    for (const block of content) {
      if (block && block.type === "tool_use" && typeof block.name === "string") {
        out.push(block.name);
      }
    }
  }
  // Flattened shape: { type:"tool_use", tool_name } or { tool_name }
  if (event?.type === "tool_use" && typeof event?.tool_name === "string") {
    out.push(event.tool_name);
  }
  if (typeof event?.tool_name === "string" && event?.type !== "tool_use") {
    // PostToolUse-style records sometimes carry tool_name at top level.
    out.push(event.tool_name);
  }
}

/** True if any collected name refers to the Priors ask_persona tool. */
export function consultedPersona(names) {
  return names.some((n) => typeof n === "string" && n.includes("ask_persona"));
}

/** True if any collected name is an artifact-changing tool (or a plan presentation). */
export function didDeliverableWork(names) {
  const deliverable = ["Edit", "Write", "NotebookEdit", "ExitPlanMode"];
  return names.some(
    (n) => typeof n === "string" && deliverable.some((d) => n === d || n.endsWith("__" + d)),
  );
}
