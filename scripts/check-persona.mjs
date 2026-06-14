// Priors Persona Gate — the hard gate.
//
//   node check-persona.mjs --gate plan   (PreToolUse: ExitPlanMode)
//   node check-persona.mjs --gate stop   (Stop)
//
// Blocks the agent until it has consulted the calibrated customer persona via the
// Priors `ask_persona` MCP tool. Fails OPEN on any internal error: a malformed
// transcript or unexpected payload must never be able to lock a session.

import {
  readStdinJson,
  isEnforced,
  personaSegment,
  toolNamesSinceLastUserTurn,
  consultedPersona,
  didDeliverableWork,
} from "./lib.mjs";

function allow() {
  // Emit nothing and exit cleanly => default permission flow / stop proceeds.
  process.exit(0);
}

async function main() {
  const gate = process.argv.includes("--gate")
    ? process.argv[process.argv.indexOf("--gate") + 1]
    : "stop";

  let payload;
  try {
    payload = await readStdinJson();
  } catch {
    return allow(); // can't read input -> don't block
  }

  const cwd = payload.cwd || process.cwd();
  if (!isEnforced(cwd)) return allow(); // not an enforced project

  const names = toolNamesSinceLastUserTurn(payload.transcript_path);
  const asked = consultedPersona(names);
  const segment = personaSegment();

  if (gate === "plan") {
    if (asked) return allow();
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason:
            `Before presenting a plan you must gather customer feedback. ` +
            `Call the ask_persona tool with segment="${segment}" to ask the calibrated ` +
            `customer persona about this plan, fold its answer into the plan (treat it as ` +
            `suggestive, never validating), then retry ExitPlanMode.`,
        },
      }),
    );
    return process.exit(0);
  }

  // gate === "stop": only block when this turn actually produced product artifacts.
  if (asked || !didDeliverableWork(names)) return allow();

  process.stdout.write(
    JSON.stringify({
      decision: "block",
      reason:
        `You changed product artifacts without checking the customer. ` +
        `Call the ask_persona tool (segment="${segment}") to validate this work against ` +
        `the calibrated customer persona before finishing. Treat its answer as suggestive, ` +
        `never validating.`,
    }),
  );
  process.exit(0);
}

main().catch(() => allow());
