# gline-mods

Claude Code plugin marketplace. Each mod is a folder at the root (see README "Add a plugin").

## Commands

- Validate manifests and hooks: `claude plugin validate .`
- Test a mod: `claude plugin test <mod>` (tests live in `mods/<mod>/hooks/*.test.tsx`)
- Reload after an edit in a live session: `/reload-plugins`
- Local marketplace, once: `/plugin marketplace add <repo path>`

## Rules

- Bump `version` in `mods/<mod>/.claude-plugin/plugin.json` on any change, and keep the description identical in `plugin.json`, `.claude-plugin/marketplace.json` and the README table.
- Commit subjects are Conventional Commits, `type(scope): summary`. CI rejects others.
- The `mod-authoring` skill (`.claude/skills/mod-authoring`) has the full mod workflow.
