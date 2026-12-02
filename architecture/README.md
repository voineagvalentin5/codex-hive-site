# Codex Hive Shared Architecture — v1.0
**Canonical engineering handbook · 2026-12-02**

## Mission
What we learn in one part of the Hive, we use in another. Each product is a specialized cell in a connected ecosystem. Build useful capabilities once, document them, and adapt them to other products where they genuinely fit. Do not force unrelated products into a single framework or restart working systems.

This handbook is the shared working context for human contributors and AI coding agents. It governs cross-product conventions, not credentials, release authorization or scientific conclusions. The current product repository and its local instructions remain authoritative for implementation details. Proposed architecture is not a claim that infrastructure already exists.

## Start here
1. [Agent working agreement](AGENT_WORKFLOW.md) — mandatory preflight, concurrent work, tests, handoff.
2. [Shared capability registry](CAPABILITIES.md) — what exists, where it lives, and what is proposed.
3. [Design and interoperability standard](DESIGN_STANDARD.md) — consistent branding, interactions and portable component contracts.
4. [Machine-readable registry](capabilities.json) — capability IDs, source locations and maturity.
5. [Hub source map](../sites.json) — imported snapshots and recorded upstream commits. These are snapshots, not automatically current source.

## Architecture boundaries
- HiveLens: proposed common visualization and spatial interaction layer. Existing Academy holograms are a candidate implementation source, not a released cross-site SDK.
- Hive Spatial Engine: proposed recursive hexagonal navigation / relationship graph. Start with real Academy content and stable identifiers; reuse later in other products.
- CombOS: long-term orchestration vision. No product is required to depend on an unfinished operating system.
- FractalFS, Argus, Sentinel and CombCore: separate storage, agent, permission and compute concerns; actual integration must be verified against the owning implementation before use. No private implementation detail is published here.

## Decision process
Product owners control releases, access, privacy, security and research claims. Cross-site changes should be reviewed as explicit proposals with migration plans and compatibility checks. Keep experimental work separate from production. Update the registry in the same change or a linked PR when a reusable capability changes. Use stable IDs; deprecate instead of silently repurposing them. Version shared contracts and record the commit that a consumer tested.

The public handbook intentionally contains no secrets, private repository contents, unreleased research results, personal information or internal security configuration. It does not grant permissions to any agent or application.
