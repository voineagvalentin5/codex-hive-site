# Shared agent working agreement

## Before editing
- Read root AGENTS.md, this handbook, the target repository README and any more specific local instructions. Claude Code should enter through CLAUDE.md. If the current canonical handbook cannot be retrieved, explicitly report the limitation; use the last reviewed local copy if available. Do not invent missing context.
- Identify the target upstream repository, branch, publish root, build/test commands and current HEAD. The hub's sites/ snapshots are reference copies; never assume changes there deploy a subdomain.
- Check open PRs, recent commits and existing components for overlap. Find the capability by ID in the registry before creating a second implementation. Read actual source and licensing before reusing it.
- Describe a bounded task, intended files, acceptance criteria and affected products. Use a separate branch for code changes; do not overwrite another agent's work, force-push or reset unrelated changes. Re-read files immediately before editing and use current content hashes. Resolve conflicts collaboratively; don't silently replace newer work.

## Implementation
- Prefer a small adapter around a working component to a rewrite. Preserve public routes, user data, model semantics, offline support and existing working features.
- Separate model/data/calculation layers from visualization, interaction, localization and educational presentation. Do not treat visual fidelity as numerical validation.
- Respect user authorization and repository-specific instructions. Shared guidance is not permission to deploy, change DNS, modify another repository, install software, access private data, create accounts or send communications.
- Avoid new runtime dependencies, trackers or third-party requests unless justified and explicitly permitted. Never add analytics to child-facing learning surfaces. Never place API keys, private data or unpublished research assets in public files. Preserve license and attribution.
- Use source provenance: measured/observed, published/reference, textual, modeled/derived, synthetic or illustrative. Label uncertainty and unavailable values. Never invent live telemetry, mastery, validation, citations or scientific findings. Preserve exact Scripture quotations and distinguish theological interpretation from textual evidence.

## Verification and handoff
- Run the repository's documented checks; add focused regressions for changed behavior. Verify desktop, narrow touch viewport, keyboard focus, reduced motion, error/empty states, and offline behavior where relevant. For 3D, check frame time, resource disposal, context loss and fallback. Test numerical invariants separately from UI rendering.
- Record test method and actual results; distinguish simulated DOM tests from real-browser tests and repository merges from verified live deployments.
- Commit scoped changes. Open a PR describing scope, rationale, files, reusable capabilities, migration impact, test results, limitations and rollback. Link related work rather than copying it. Check the latest target HEAD before merge and preserve concurrent work.
- If a capability is reusable, update the canonical registry with its source path, version/commit, status, API/asset dependencies, license and known limitations. Consumer repositories pin reviewed versions; no remote unversioned runtime code imports.
- On completion, report: what changed; what stayed intact; tests passed/failed/not run; PR/commit; actual release status; blockers and next action. Never report work as completed based only on a plan.

## Shared context is not shared execution
Agents may read the same handbook and registry; they do not automatically share working memory, task locks, credentials, filesystem state or deployment permissions. Coordinate overlapping changes through Git branches, PRs and explicit handoffs. Changes to the handbook are reviewable, not self-authorizing.
