---
name: cleanup-worktrees
description: Use when asked to clean up, prune, or remove stale git worktrees. Checks each worktree under .worktrees/ for associated GitHub PRs, flags those whose PRs are closed or merged, and deletes the flagged worktrees and branches only after the user confirms.
---

# Cleanup Worktrees

Find worktrees whose work is finished (their PR is closed or merged), show them to the user, and delete them only after explicit confirmation.

## Step 1: List worktrees

Run from the main repo root (not from inside a worktree):

```bash
git worktree prune
git worktree list --porcelain
```

Consider only worktrees under `<repo-root>/.worktrees/`. Skip the main worktree and any entry marked `detached` (no branch to look up). Record each worktree's path and branch (strip `refs/heads/`).

## Step 2: Find associated PRs

Fetch every PR once instead of querying per branch:

```bash
gh pr list --state all --limit 200 --json number,state,headRefName,title,url
```

Match PRs to worktrees by `headRefName == branch`. A branch can have several PRs; classify each worktree:

| PRs for the branch | Status | Flag for deletion? |
|---|---|---|
| Any `OPEN` | open | No |
| None open, at least one `CLOSED` or `MERGED` | closed | **Yes** |
| None | no PR | No |

If `gh` is unavailable or not authenticated, stop and tell the user — don't guess.

## Step 3: Check for local work at risk

For each flagged worktree, check whether deleting it would lose anything:

```bash
git -C <path> status --porcelain                        # uncommitted changes
git -C <path> log --oneline @{upstream}..HEAD 2>/dev/null  # unpushed commits (or: no upstream)
```

Note any uncommitted changes, unpushed commits, or missing upstream as a warning on that row.

## Step 4: Present the report and ask for confirmation

Show a table of **all** worktrees so the user sees what is kept and why:

```
| Worktree | Branch | PR(s) | Status | Action | Warnings |
```

Then ask the user (use AskUserQuestion) whether to delete all flagged worktrees, pick a subset, or cancel. If any flagged row has warnings, call them out in the question. If nothing is flagged, say so and stop.

**Never delete anything without this confirmation.**

## Step 5: Delete confirmed worktrees

For each confirmed worktree, from the main repo root:

```bash
git worktree remove <path>
git branch -D <branch>
```

- `git worktree remove` refuses dirty worktrees. Only add `--force` if the user explicitly confirmed deleting that worktree despite its uncommitted-changes warning.
- `-D` is needed because closed-but-unmerged PR branches aren't merged locally; the user's confirmation covers this. Mention in the confirmation question that the local branch is deleted too.
- Do not delete remote branches.

After deleting, remove empty parent dirs left behind (e.g. `.worktrees/feat/`) with `find .worktrees -type d -empty -delete`, then run `git worktree list` and report what was removed, what was kept, and any failures.
