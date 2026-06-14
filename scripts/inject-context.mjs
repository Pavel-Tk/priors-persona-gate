// Priors Persona Gate — soft priming (UserPromptSubmit).
//
// Reminds the agent, at the start of each prompt in an enforced project, that it
// must consult the customer persona before committing to product/design work — so
// it calls ask_persona early and rarely hits the hard gates. No-op outside scope.
// Fails open: never blocks a prompt.

import { readStdinJson, isEnforced, personaSegment } from "./lib.mjs";

async function main() {
  let payload;
  try {
    payload = await readStdinJson();
  } catch {
    return process.exit(0);
  }

  const cwd = payload.cwd || process.cwd();
  if (!isEnforced(cwd)) return process.exit(0);

  const segment = personaSegment();
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "UserPromptSubmit",
        additionalContext:
          `[Priors Persona Gate] For this project you MUST consult the customer before ` +
          `committing to product or design work: call the ask_persona tool ` +
          `(segment="${segment}") and weigh its answer. Plans cannot be presented and ` +
          `product edits cannot be finished until you have. Treat persona output as ` +
          `suggestive, never validating.`,
      },
    }),
  );
  process.exit(0);
}

main().catch(() => process.exit(0));
