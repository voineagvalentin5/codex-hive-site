# Capability registry — initial inventory

Status definitions: **existing-local** = a documented implementation in its owner repository; **candidate** = identified reuse opportunity, extraction/testing still required; **proposed** = design only. None of these statuses implies a production cross-site SDK.

| ID | Capability | Source / ownership | Status | Reuse direction |
|---|---|---|---|---|
| hive.chrome | Shared website chrome | codex-hive-site: tools/hub_chrome.py; docs/assets/hub/hub.css | existing-local | Review existing home navigation, assets and branding before redesigning. |
| hive.brand | Brand system: logo family, color/type tokens, file kit, social templates | codex-hive-site: docs/brand/; docs/assets/brand/ (brand-tokens.css); tools/brand/build_brand_pngs.py | existing-local | Subdomains adopt tokens/submark in their own repos; metallic emblem remains hero master. |
| hive.inspect3d | Holographic part selection and contextual inspection | hive-academy: lesson3d/; history/pont-du-gard/; science/aqueduct/ | candidate | Extract selection, focus, dimming, part metadata and touch/keyboard adapters for Astra, anatomy, engineering and research. |
| hive.layers | Cutaways and layer inspection | hive-academy: history/tabernacle/, history/solomons-temple/, history/great-pyramids/, science/atmosphere/, science/geology/ | candidate | Review model-specific cutaways and layers; do not assume a generic peel/explode API exists. |
| hive.illumination | Illuminated interaction states | hive-academy: science/matter/illumination.css | existing-local | Port opt-in tokens and accessible state behavior; currently scoped to Matter Explorer. |
| hive.learning-depth | Six-level lesson presentation | hive-academy: learning/depth.js, learning/depth.css, learning/*.json | existing-local | Reuse schema and optional narration for education; preserve original lesson models and privacy. |
| hive.physics | Analytical physics labs and scientific renderers | hive-academy: science/matter/ | existing-local | Reuse tested calculations separately from SVG/canvas; retain scientific assumptions. |
| hive.orbits | Orbital explorer and source-aware telemetry | hive-astra: README.md and implementation | existing-local | Reuse object inspection and data/source status patterns; documented simplified orbits are not JPL ephemerides. |
| hive.text | Interlinear text, study and cross-reference visualization | hive-scribe: README.md and implementation | existing-local | Inspect cross-reference ring/sphere concepts for relationship navigation; preserve text licensing and offline behavior. |
| hive.spatial | Recursive hexagonal knowledge navigation | Hive Spatial Engine architecture proposal | proposed | Build a real-content Academy prototype first, then test portability to CombOS and HiveLens. |
| hive.lens | Cross-product visualization adapter / SDK | HiveLens architecture proposal | proposed | Start with holographic inspector extraction and a second consumer; no shared SDK released by this documentation. |

## Recommended first reuse pilot
1. Inspect actual lesson3d source, vendor version, asset metadata, and browser lifecycle. Record reviewed commit and existing API.
2. Extract only the proven inspector behaviors into a small versioned module with an example, tests, accessibility and fallback.
3. Integrate in a separate branch in one second product (Astra planetary layers is a strong candidate). Compare against its existing features before migration.
4. Update this registry, record the tested version, and promote only after both consumers pass tests. Keep each original feature usable and rollback possible.

## Repository map
The hub's sites.json records the imported upstream snapshots for Academy, Astra, Babble, Buzz Newz, Scribe, ERO and the CombOS demo. Scripture Atlas is an additional independent public repository. Always check upstream for current files. Private implementation details are not part of this public registry.

For a new capability record: ID, purpose, owner repository/path, maturity, API/asset contract version, reviewed commit, consumers, dependencies, license/source, tests, limitations and next migration step. Unknown fields should remain unknown; do not fabricate them.
