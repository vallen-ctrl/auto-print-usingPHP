# Git Workflow

## Starting new work

If the user wants to add something new (feature, page, fix, etc.), create a new branch yourself BEFORE starting any work. Do not ask the user to do it.

Branch name format: `fitur/<deskripsi-singkat>`

- Use lowercase, words separated by `-`, no spaces, no special characters.
- Example: `fitur/tambah-halaman-login`

Steps:

1. Check the current branch with `git status`.
2. Create and switch to the new branch: `git checkout -b fitur/<deskripsi-singkat>`.
3. Only then start working on the todo.

## After finishing the todo

When all todo items are done, perform these steps in order:

1. Create and switch to a new feature branch using `git switch -c fitur/<deskripsi-singkat>`. Use a unique branch name that describes the feature. Do not work directly on `main` or another shared branch.
2. Stage all changes using `git add .`.
3. Commit the changes using `git commit -m "fitur: <deskripsi fitur>"`.
4. Push the feature branch to the remote repository. The remote is fixed to `git@github.com:vallen-ctrl/auto-print-usingPHP.git` and the app must be placed under `printer-webaap/` inside that repo, so follow the steps in `docs/push-to-github.md`. Never push straight to `main`.

## Important rules

- Always create a separate branch for each feature before staging, committing, or pushing changes.
- Do not rename the existing branch using `git branch -M`, because it can rename a shared branch and cause conflicts.
- Do not push feature changes directly to `main` or another shared branch.
- Ensure the branch name is unique and relevant to the feature being implemented.
- If the feature branch already exists, switch to it using `git switch fitur/<deskripsi-singkat>` instead of creating it again.
- Push only the feature branch you worked on, so different features can be developed independently and merged later.
- Never push to `main`, never force-push.
- Never push `vendor/`, `node_modules/`, `public/build/`, `.env`, or `public/hot` (they are already in `.gitignore`).
- If the feature branch already exists on the remote, add a new commit on top of it (`-p origin/fitur/<deskripsi-singkat>` in the `git commit-tree` step) so the push is still a fast-forward.
