---
name: foto-collage-release
description: >-
  Releases the photo collage app: runs the tests, bumps the service worker cache, commits, pushes to GitHub Pages and checks the live app.
  Use only when the user explicitly asks to release or publish FotoCollagePrinter, e.g. "mach einen Release", "veröffentliche die Foto-Collage".
---

# Release the photo collage app

Every push to `main` goes live for family and friends at once. Stop at the first step that fails and tell the user; never push with failing tests.
Run all commands in the project folder. The Git rules (address, commit messages, checks) are in `../AGENTS.md`; read them first.

## 1. See what goes out

- `git fetch`, then `git status -sb`, `git diff origin/main` and `git log --oneline origin/main..HEAD`. Untracked files appear only in `git status`.
- If `origin/main` has commits that are missing locally, stop and ask.
- If there is nothing to release, say so and stop.
- If there are changes that don't seem to belong to this release, ask which ones should go out.

## 2. Check the documentation

- `README.md` and `README.en.md` must match the app and each other.
- `AGENTS.md` must match changed behavior.

## 3. Bump the cache

- Needed if a file listed in `ASSETS` in `sw.js`, or `sw.js` itself, differs from `origin/main`. Without it, installed apps keep the old files.
- Raise `CACHE` (`foto-collage-vN`) to one more than the version on `origin/main`: `git show origin/main:sw.js`. Raise it only once per release.
- If only documentation, tests or agent files changed, leave it as it is.
- A new file that the app loads must also be in `ASSETS`. The test `offline` checks it.

## 4. Test

- `powershell -NoProfile -ExecutionPolicy Bypass -File tests\run-tests.ps1` must end with exit code 0 and "0 fehlgeschlagen". Always run all suites, also for small changes.
- Don't start several runs at the same time: they use the same browser ports.

## 5. Commit and push

- Stage files by name, not with `git add -A`. Check the staged files: the repository is **public**.
- Put the cache bump in the same commit as the app change it belongs to. If that is already committed, use a separate commit: `Bump cache to vN`.
- Check the addresses of all outgoing commits as described in `../AGENTS.md`, then `git push origin main`. Never force-push.

## 6. Check the live app

- Wait for the build of this commit, usually one or two minutes. Ask every 15 seconds, for at most 5 minutes:
  `gh api repos/franzpoplavski-blip/foto-collage/pages/builds/latest --jq '.status + " " + .commit'`
  It must report `built` and the hash from `git rev-parse HEAD`. On `errored`, show the user `.error.message`.
- Compare the live files with the commit. It must print nothing (Git Bash):

```
for f in sw.js $(git ls-files index.html manifest.webmanifest css js lang icons); do
  a=$(git show "HEAD:$f" | sha256sum)
  b=$(curl -sf "https://franzpoplavski-blip.github.io/foto-collage/$f?v=$(git rev-parse --short HEAD)" | sha256sum)
  [ "$a" = "$b" ] || echo "DIFFERENT: $f"
done
```

## 7. Report

Tell the user in German: what is live now, the cache version, the test result and the link https://franzpoplavski-blip.github.io/foto-collage/.
Installed apps show the new version only after being opened a second time, because they answer from the cache first.
If touch, printing or iOS behavior changed, say what the user should try on the iPad or iPhone.

If something is broken after the push, propose `git revert` plus a new cache version, and ask before doing it.
