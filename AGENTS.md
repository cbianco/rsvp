# RSVP

Converse in Italian. Write new persisted text in English. Preserve existing Italian material.

## Poteto agent pyramid

Use the installed poteto-mode skill for feature work. Follow the operator's role and effort settings in `~/.cursor/rules/pstack-models.mdc` when available. Resolve roles at run time.

1. The lead owns the user outcome, the data contract, and the final check in Chrome.
2. Assign one owner to each independent change. Give every worker a file boundary and observable acceptance criteria. Use separate directories for competing implementations. The lead chooses and integrates one result.
3. Give a fresh verifier the integrated change and the reproduction commands. The verifier reports observed failures to the lead. The lead fixes and rechecks them before delivery.

Keep small changes with one owner. Use the supported local equivalent if a named role is unavailable. Keep project contents local unless the user authorizes external review.

## Test pyramid

Run the [verification checks](docs/verification.md) in order. Cover playback rules in Node, extraction with rendered DOM fixtures, and the full toolbar action in a clean Chrome profile. Add regression cases at the lowest level that can reproduce the behavior. A skipped browser check leaves browser behavior unverified.

## Extension boundaries

Keep runtime and tests free of third-party packages. Chrome loads `extension/` directly.
Keep site selectors in `extension/adapters/`. Register each supported origin in `extension/sites.js` and scope its packaged resources in the manifest. The player consumes paragraph strings and monotonic timestamps. Keep browser APIs and scheduling outside it.
