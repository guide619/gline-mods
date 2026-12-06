# Contributing

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`.

- Types: `feat` (new mod or feature), `fix`, `docs`, `chore`, `refactor`, `perf`, `test`, `build`, `ci`, `style`, `revert`.
- Scope is optional, for example `feat(done-sound): ...`.
- Add `!` after the type, or a `BREAKING CHANGE:` footer, for breaking changes.

Pull requests fail CI if any commit subject does not match.

1. Create a branch from `master`: `git switch -c my-change`.
2. Make your change. To add a mod or skill plugin, follow "Add a plugin" in the [README](README.md).
3. Bump the `version` in the plugin's `.claude-plugin/plugin.json` if you changed it.
4. Check the manifests: `claude plugin validate .`
5. Push the branch and open a pull request into `master`. Direct pushes to `master` are not allowed for contributors.

A maintainer reviews the PR. Releases are tagged on `master` with `gh release create`.
