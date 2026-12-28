# Codex Hive Labs brand assets

The brand system lives at **/brand/** on the site. This folder holds the files.

## Logo family (flat vector redraw of the metallic emblem)

| File | Use |
|---|---|
| `logo-primary.svg` / `.png` | Default horizontal lockup, dark backgrounds |
| `logo-primary-light.svg` / `.png` | Same, light backgrounds |
| `logo-secondary.svg`, `logo-secondary-light.svg` | Stacked lockup, square-ish spaces |
| `logo-simplified.svg`, `logo-simplified-light.svg` | Wordmark only |
| `submark.svg` / `.png`, `submark-light.*` | C-and-bars alone: avatars, icons, favicons |
| `logo-mono-black.*`, `logo-mono-white.*` | One-color reproduction |
| `submark-mono-black.svg`, `submark-mono-white.svg` | One-color submark |
| `favicon.svg`, `favicon-16/32/48/180/192/512.png`, `favicon.ico` | Browser / app icons |

The metallic master (`tools/logo/codex-hive-logo-metallic-cutout.png`,
header `docs/assets/cohesion/chl-metal-*.png`) remains the hero version for
large display. The flat family is for small sizes, UI, print and one-color work.

## Color roles (`brand-tokens.css`)

- Primary — Hive Amber `#F2A900` · `--brand-primary`
- Neutral — Paper `#F5F6F7` · `--brand-neutral`
- Accent — Amber Hot `#FFC132` · `--brand-accent`
- Dark — Ink `#07090D` · `--brand-dark`
- Support: Graphite `#161A21`, Steel `#D8DBE0`, Muted `#9CA2AC`,
  Amber Deep `#B96A00` (amber text on light), Gold Soft `#F9C978` (homepage display)

## Type roles

Headlines: condensed stack (`--brand-font-headline`) · Body / Interface:
Inter/system stack (`--brand-font-body`, `--brand-font-interface`) ·
Fallback: system sans (`--brand-font-fallback`) · Mono: `--brand-font-mono`.
No webfont downloads; every role resolves on-device.

## Social templates

`social-9x16.svg` (1080×1920), `social-4x5.svg` (1080×1350),
`social-1x1.svg` (1080×1080), `social-16x9.svg` (1920×1080).
Recomposed per ratio, with a dashed 8% safe-area guide — delete the guide
layer before export.

## Regenerating PNG exports

SVG files are the masters. Transparent PNG + ICO exports regenerate with:

```powershell
py -3 tools/brand/build_brand_pngs.py
```

(requires Pillow: `pip install pillow`)
