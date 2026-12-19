# Workspace Tracking & Documentation Rules

This repository maintains its product specs, architecture docs, feature checklist, and session handoff in `.agent-workspace/`.

## Start of every session
1. Read `.agent-workspace/AGENTS.md` for project hard rules and source-of-truth order.
2. Read `.agent-workspace/PROGRESS.md`, `.agent-workspace/feature_list.json`, and `.agent-workspace/LESSONS.md` to understand current state before making changes.
3. When implementing or updating a feature, read the corresponding spec in `.agent-workspace/specs/<domain>/` (`spec.md`, `plan.md`, `tasks.md`).

## After every feature or codebase update
1. Update `.agent-workspace/PROGRESS.md` with what was implemented, modified, or verified, and update the "Next recommended task" section.
2. Update `.agent-workspace/feature_list.json`: set `"passes": true` for any feature whose acceptance criteria are fully implemented and verified (in a browser or confirmed by the user). Never delete, rename, or weaken acceptance criteria without explicit approval.
3. Update `.agent-workspace/LESSONS.md` if any reusable discovery, pitfall, or convention was uncovered.
4. Keep `.agent-workspace/ARCHITECTURE.md` or relevant `.agent-workspace/specs/` in sync if an approved change alters architecture or scope.
