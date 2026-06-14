---
name: customer-persona-check
description: How to consult the calibrated customer persona via the Priors ask_persona MCP tool. Use whenever planning a feature, making a product/design decision, or finishing product work — the Priors Persona Gate hard-blocks plans and edits until you have.
---

# Customer Persona Check

This project gates work behind **customer feedback**. Before you present a plan or
finish product/design work, you must ask the calibrated customer persona for its
reaction using the Priors `ask_persona` MCP tool. The persona is a synthetic
customer tuned to real interview data for a target segment.

## When to call it

- **Before `ExitPlanMode`** — the plan gate denies plan presentation until you have asked.
- **Before finishing a turn that edited artifacts** (`Edit`/`Write`/`NotebookEdit`) — the stop gate blocks until you have asked.
- Proactively, whenever you are about to commit to a feature, scope, or design direction.

Pure read-only / Q&A turns are not gated — don't add ceremony where none is required.

## How to call it

Use the `ask_persona` tool exposed by the bundled `priors` MCP server. Pass the
configured segment (the gate's reminder text states which one, from
`PRIORS_PERSONA_SEGMENT`):

```
ask_persona({
  question: "<a concrete, decision-relevant question about the plan or change>",
  segment: "<the configured segment, e.g. accountant>"
})
```

Ask a **specific, falsifiable** question — the value the feature delivers, the
tradeoff you're about to make, the wording of an interface — not "do you like this?".
You may also target one persona with `personaDisplayId: "P-###"` if you know it.

## How to use the answer

- Each answer is stamped with the persona id and a **fidelity** score (`NN% ±M`). Lower fidelity ⇒ weigh it more cautiously.
- **Synthetic input suggests, it never validates.** Use it to surface risks, sharpen scope, and adjust direction — not as proof. Mirror Priors' own standing caveat.
- Briefly reflect the persona's reaction in your plan or summary (what it raised, what you changed or consciously kept).

## Troubleshooting

- Tool not available ⇒ the `PRIORS_MCP_URL` / `PRIORS_API_KEY` env vars are unset or the hosted Priors MCP is unreachable.
- Empty answers ⇒ no **calibrated** persona exists for that segment on the server (see `PRIORS-SERVER-SETUP.txt`).
