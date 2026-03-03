---
description: "Import team review feedback from Planclave. Usage: /planclave-import <plan-id>"
allowed-tools: Bash(planclave:*)
---

## Planclave Review Feedback

!`planclave import $ARGUMENTS`

## Instructions

The review above contains team feedback organized by block line ranges.

**Finding the plan file**: The "Plan file" field above contains the filename.
Read it directly from `~/.claude/plans/{filename}` — do not search or grep.

Incorporate feedback from open threads into your revised plan.
Resolved threads indicate the reviewer is satisfied — keep the current
approach by default, but adjust at your discretion. Consider reviewer
completion status as well.

Write a revised plan reflecting the feedback, then request approval.
