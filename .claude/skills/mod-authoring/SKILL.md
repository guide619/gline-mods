---
name: mod-authoring
description: Create or update a mod in the gline-mods marketplace (this repo). Use when asked to add a mod, change a mod's hooks, buttons, rows, state or tests, or prepare a mod change for a PR.
---

# Mod authoring (gline-mods)

Each mod is a folder at the repo root:

- `mods/<mod>/.claude-plugin/plugin.json`: name, version, description.
- `mods/<mod>/hooks/hooks.json`: `{ "modules": ["./register.tsx"] }`.
- `mods/<mod>/hooks/register.tsx`: `export const register: Register = on => { ... }`.
- `mods/<mod>/hooks/register.test.tsx`: optional, uses `claude-code/testing`. See `mods/detail-levels/hooks/register.test.tsx`.
- `mods/<mod>/tsconfig.json`: extends `./.claude-plugin/types/tsconfig.json`.

For the engine API (events, `$`, `ui.render`, streaming hooks, `$.store`, `$.state`), use the `plugin-authoring` skill. Do not copy API detail into this skill.

## Steps

1. **Pick the starting point.** Update: read the mod's `register.tsx` and test first. Create: copy the shape of `model-status` (small, no store) or `detail-levels` (store plus test).
   Done when: you can name every event the mod hooks and every value it reads or writes.

2. **Edit the module.** Session-only values live in module variables. Values that must survive a restart go in `$.store`.
   Done when: every hook either calls `next` on purpose or answers on purpose.

3. **Test new logic.** Any branch, loop or parser gets a case in `register.test.tsx`. Run `claude plugin test <mod>`.
   Done when: the test run output shows it passing.

4. **Validate.** Run `claude plugin validate .` from the repo root.
   Done when: it prints "Validation passed". The existing author and icon warnings are expected.

5. **Version and sync.** Bump `version` in `mods/<mod>/.claude-plugin/plugin.json` (minor for a feature, patch for a fix). Make the description match in `plugin.json`, `.claude-plugin/marketplace.json` and the README table.
   Done when: the three descriptions are identical.

6. **New mod only:** add an entry to `plugins` in `.claude-plugin/marketplace.json` and a row in the README table.
   Done when: `claude plugin validate .` still passes.

7. **Check live.** Once per machine: `/plugin marketplace add <repo path>`. After each edit: `/reload-plugins`. Report what the UI showed, not what you expect it to show.
   Done when: the change is visible, or the failure is reported with the reload output.

8. **Commit.** Work on a branch, never on `master`. Subject follows Conventional Commits, for example `feat(<mod>): ...`. End the message with the Co-Authored-By line the user's settings require. Do not push unless asked.
   Done when: `git log -1` shows the subject and the branch is not `master`.

## Rules

- Keep one module file until a second file earns its place.
- Add no dependency for a few lines of code.
- Describe a mod in one line; the same line goes in all three places from step 5.
