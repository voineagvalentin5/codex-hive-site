# Codex Hive design and interoperability standard — v1

## Visual language
Premium, restrained, graphite/charcoal surfaces, warm gold for identity and structure, cyan for scientific information, violet for quantum/spatial concepts and green or other accents for appropriate domain semantics. Prefer the official brand assets and the product's existing typography over improvised logos. Existing hub CSS and Academy illumination CSS are reference implementations, not an instruction to overwrite every site's theme. Colors communicate meaning, never status alone.

Idle controls remain subdued; hover and keyboard focus produce a strong but controlled illumination; a selected item remains visibly selected after the pointer leaves. Use persistent selection on touch, meaningful focus rings, accessible names and adequate contrast. Target touch controls around 44 CSS px when practical. Respect reduced-motion preferences. Avoid decorative animation that obscures measurements. Retain existing home/breadcrumb navigation, direct links, back behavior and functional mobile layouts. Provide a plain fallback when WebGL or JavaScript is unavailable.

## Portable visualization contract (proposed)
HiveLens adapters should expose a stable component ID, version, input data schema, explicit units, source provenance, asset license and supported capabilities. Model objects need stable IDs distinct from labels, parent/child relationships, bounds, selection state and optional source references. Use glTF/GLB for portable assets when suitable; define coordinate system, axes, units, transforms, material names and layer IDs. Do not silently reinterpret coordinate systems or infer scientific quantities from render sizes. Keep render-specific code separate from model data.

A reusable inspector should support selecting by stable ID, highlighting/dimming, focus, hide/show, isolate, optional cutaway and explode, reset, and synchronized contextual text. Capabilities are optional and must be declared; don't advertise an operation the asset doesn't support. The existing Academy lesson3d implementation is the initial extraction candidate. Adopt as a local versioned adapter only after reviewing the source and dependencies; no forced framework migration.

## Spatial navigation contract (proposed)
Nodes represent actual subjects, concepts, products or components, with stable IDs, labels, parent/relationship edges, availability and destination links. Use deterministic hex placement with no overlapping targets, recursive focus with breadcrumb/back and searchable list alternative. Distinguish a navigation hierarchy from cross-domain relationships. Show unavailable planned nodes explicitly. Do not invent activity or mastery data. Begin with Academy's actual lesson catalog; the CombOS interface is a later consumer, not a dependency.

## Universal presentation
The six Academy depths are Seeds (notice), Discoverer (describe), Explorer (explain), Investigator (measure), Scholar (calculate) and Researcher (evaluate). These are voluntary presentation choices, never age gates, ability labels or permissions. Share the underlying subject and validated models. Provide original explanations, vocabulary, quests, answers, narration when available and progressive control disclosure. Existing guide layer changes explanations, not all experiment controls. Other products may use a simpler expert/basic inspector without importing the entire curriculum.

## Integration
Use explicit, versioned local modules or packages once extracted and tested. Publish a schema, migration notes, changelog and tests before promoting a candidate to shared production. Do not load arbitrary latest code from another site's origin; no implicit cross-site storage/authentication. Each product owns its release pipeline and security boundary. Preserve current service-worker scopes and cache versions, and provide offline/failure behavior when applicable.
