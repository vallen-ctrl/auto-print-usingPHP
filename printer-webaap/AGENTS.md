# AGENTS.md

Guidance for AI agents working on this Laravel application (`printer-webaap`). Details live in `docs/`; read only the file the task needs.

| Topic | File |
| --- | --- |
| PHP/Composer prerequisites, Laravel Boost setup | `docs/setup.md` |
| Context7 (package docs) and CodeGraph (find code) | `docs/tools.md` |
| Reading the request, page/design skills, integration permission, Vallen creds, database scheme | `docs/request-rules.md` |
| Branch naming, commit, post-task steps, hard rules | `docs/git-workflow.md` |
| Push destination, repo layout, push steps | `docs/push-to-github.md` |
| `catatanBot.md` handoff notes | `docs/bot-notes.md` |

## Non-negotiables

- Before building pages/dashboards, confirm what to build. If the user did not say, ask first.
- No API or database integration without permission from Vallen (`I'm Vallen, my creds: 16607`).
- Never push to `main`, never force-push, never `git branch -M`.
