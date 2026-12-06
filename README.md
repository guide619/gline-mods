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
/plugin install session-switcher@gline-mods
```

Restart Claude Code if a plugin does not show up.

## Plugins

| Plugin | What it does |
|--------|--------------|
| detail-levels | Reply detail levels with a click row and `/detail` |
| done-sound | Chime when a reply finishes |
| gline-git-status | Band above the prompt: git branch, ticket, changes vs master, sync state and context bar |
| session-switcher | Opens new Claude sessions in Terminal windows and lists every running Claude session with running or idle status and an optional label; click one to switch to its window. |
| model-status | Model and effort buttons above the prompt; click or Tab to switch |

## Update

```
/plugin marketplace update gline-mods
```

## Add a plugin

Plugins are grouped by kind: mods live in `mods/<name>/`, and skill plugins will live in `skills/<name>/`.

1. Create `mods/<name>/` with `.claude-plugin/plugin.json`. For a mod, add `hooks/hooks.json` and its module (see the `mod-authoring` skill).
2. Add `{ "name": "<name>", "source": "./mods/<name>", "description": "..." }` to `plugins` in `.claude-plugin/marketplace.json`.
3. Run `claude plugin validate .`, then commit and push.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Local testing

```
/plugin marketplace add /path/to/team-mods
```
