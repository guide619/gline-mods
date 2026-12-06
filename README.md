# gline-mods

Team marketplace of Claude Code mods.

## Install

In Claude Code, add the marketplace once:

```
/plugin marketplace add guide619/gline-mods
```

Then install any plugin:

```
/plugin install detail-levels@gline-mods
/plugin install done-sound@gline-mods
/plugin install gline-git-status@gline-mods
/plugin install model-status@gline-mods
```

Restart Claude Code if a plugin does not show up.

## Plugins

| Plugin | What it does |
|--------|--------------|
| detail-levels | Reply detail levels with a click row and `/detail` |
| done-sound | Chime when a reply finishes |
| gline-git-status | Band above the prompt: git branch, ticket, changes vs master, sync state and context bar |
| model-status | Model and effort buttons above the prompt; click or Tab to switch |

## Update

```
/plugin marketplace update gline-mods
```

## Add a plugin

A plugin is a folder at the repo root. It can hold mods, skills, or both.

1. Create `<name>/` with `.claude-plugin/plugin.json`.
2. For a mod, add `hooks/hooks.json` and its module (see the `mod-authoring` skill). For a skill, add `skills/<skill>/SKILL.md`. A plugin can have both.
3. Add `{ "name": "<name>", "source": "./<name>", "description": "..." }` to `plugins` in `.claude-plugin/marketplace.json`.
4. Run `claude plugin validate .`, then commit and push.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Local testing

```
/plugin marketplace add /path/to/team-mods
```
