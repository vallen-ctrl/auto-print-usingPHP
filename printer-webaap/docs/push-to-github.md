# Push Destination and Repository Layout

The only push destination is this repository (already configured as `origin`):

```
git@github.com:vallen-ctrl/auto-print-usingPHP.git
```

Authentication uses SSH (`ssh -T git@github.com`). If `origin` is missing:

```sh
git remote add origin git@github.com:vallen-ctrl/auto-print-usingPHP.git
```

## Important: the application lives in a subfolder of that repo

- This working folder (`printer-webaap`) **is** the Laravel application root.
- In the GitHub repository, this application is stored inside the `printer-webaap/` folder, together with unrelated files that belong to `main` (`vendor/`, `temp/`, `TUGAS/`, `coba/`, `ziping/`, `OfficeToPDF.exe`, several `.php` files, etc.).

Therefore:

- Never run a plain `git push` from a checkout whose history has the app files at the repository root. The pushed branch would have an unrelated history, and its diff against `main` would look like the whole repository was deleted and re-created.
- Every pushed commit must be built **on top of `origin/main`**, with this folder's content placed under `printer-webaap/`. That keeps the diff small, correct, and reviewable.
- Note: this Linux checkout already uses that layout (repository root is the parent folder and the app sits in `printer-webaap/`). There, a normal `git push origin fitur/<deskripsi-singkat>` from the repository root is enough. The steps below are for a checkout where the app files sit at the root.

## Steps to push a feature

1. `git fetch origin main`
2. Make sure all work is committed locally, on branch `fitur/<deskripsi-singkat>`.
3. Build the push-ready commit (PowerShell):

```powershell
# basis: origin/main, isi folder ini diletakkan di bawah printer-webaap/
$idx = Join-Path $env:TEMP "push-index"
Remove-Item $idx -Force -ErrorAction SilentlyContinue
$env:GIT_INDEX_FILE = $idx
git read-tree --empty
git read-tree --prefix=printer-webaap/ HEAD
foreach ($e in (git ls-tree origin/main)) {
    $s = $e -split "`t", 2; $m = $s[0] -split ' '; $name = $s[1]
    if ($name -eq 'printer-webaap') { continue }
    if ($m[1] -eq 'tree') { git read-tree --prefix="$name/" $m[2] }
    else { git update-index --add --cacheinfo "$($m[0]),$($m[2]),$name" }
}
$tree = (git write-tree).Trim()
$commit = (git commit-tree $tree -p origin/main -m "fitur: <deskripsi fitur>").Trim()
Remove-Item Env:GIT_INDEX_FILE
Remove-Item $idx -Force -ErrorAction SilentlyContinue
```

4. Verify the diff **before** pushing:

```powershell
git diff --stat origin/main $commit
```

The output must list only the files you changed, all under `printer-webaap/`. If it lists hundreds of files, or any deletion, stop and fix step 3.

5. Also verify that no file from `main` would be lost. This must print nothing:

```powershell
Compare-Object (git ls-tree -r --name-only origin/main:printer-webaap) (git ls-tree -r --name-only HEAD) |
  Where-Object SideIndicator -eq '<='
```

6. Push the commit as a feature branch (never `main`):

```powershell
git push origin "${commit}:refs/heads/fitur/<deskripsi-singkat>"
```

7. Report to the user: branch name, commit hash, and the pull request link, `https://github.com/vallen-ctrl/auto-print-usingPHP/pull/new/<branch>`.
