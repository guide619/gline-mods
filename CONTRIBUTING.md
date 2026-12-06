# Contributing

1. Create a branch from `master`: `git switch -c my-change`.
2. Make your change. To add a plugin, follow "Add a plugin" in the [README](README.md).
3. Bump the `version` in the plugin's `.claude-plugin/plugin.json` if you changed it.
4. Check the manifests: `claude plugin validate .`
5. Push the branch and open a pull request into `master`. Direct pushes to `master` are not allowed for contributors.

A maintainer reviews the PR. Releases are tagged on `master` with `gh release create`.
