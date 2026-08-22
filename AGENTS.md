# InWisible Project Guidance

## Stack and structure

- Use Next.js App Router, React, and strict TypeScript.
- Keep route-level UI in `app/`, reusable browser behavior in focused hooks or
  components, and deterministic game rules in plain TypeScript modules.
- Prefer CSS Modules and the existing global stylesheet over new styling
  dependencies.

## Product constraints

- This is a child-facing language-learning game. Keep instructions short,
  encouraging, keyboard-accessible, and understandable without color alone.
- Microphone access must start from an explicit user action. Handle denied and
  unsupported microphone/speech-recognition states without trapping the user.
- Never expose provider API keys or server-only credentials in client code.
- Respect `prefers-reduced-motion` for decorative motion and celebrations.

## Validation

- Run `npm run typecheck`, `npm run lint`, and `npm run build` for app changes.
- For interaction changes, verify the main path and error/fallback states in a
  real browser at both mobile and desktop widths.
- Do not hand-edit generated files, including `package-lock.json`.

## Commits

- Do not add `Co-authored-by` trailers or otherwise attribute commits to an
  assistant, agent, or other person who did not author the change.
