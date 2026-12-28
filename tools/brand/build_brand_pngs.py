#!/usr/bin/env python3
"""Generate transparent PNG + ICO exports for the Codex Hive Labs brand kit.

The SVG files in docs/assets/brand/ are the masters. This script redraws the
same flat mark with Pillow so PNG exports can be produced anywhere without an
SVG rasterizer:

    py -3 tools/brand/build_brand_pngs.py        # Windows
    python3 tools/brand/build_brand_pngs.py      # macOS / Linux

Outputs land in docs/assets/brand/. Requires Pillow (pip install pillow).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "docs" / "assets" / "brand"

AMBER = (242, 169, 0, 255)
STEEL = (216, 219, 224, 255)
GRAPHITE = (22, 26, 33, 255)
INK = (7, 9, 13, 255)
MUTED = (156, 162, 172, 255)
DEEP = (185, 106, 0, 255)
BLACK = (0, 0, 0, 255)
WHITE = (255, 255, 255, 255)

FONT_CANDIDATES = [
    # Windows
    "C:/Windows/Fonts/arialn.ttf", "C:/Windows/Fonts/arialnb.ttf",
    "C:/Windows/Fonts/arial.ttf",
    # macOS
    "/System/Library/Fonts/Supplemental/Arial Narrow.ttf",
    "/Library/Fonts/Arial Narrow.ttf",
    # Linux
    "/usr/share/fonts/truetype/noto/NotoSans-CondensedBold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_mark(draw, ox, oy, scale, c_color, bar_color):
    """Flat hive mark in a 120x120 box at (ox, oy), matching the SVG masters."""
    def pts(seq):
        return [(ox + x * scale, oy + y * scale) for x, y in seq]

    draw.polygon(pts([(62, 8), (18, 34), (18, 86), (62, 112),
                      (62, 92), (38, 76), (38, 44), (62, 28)]), fill=c_color)
    for y in (24, 43, 62, 81):
        draw.polygon(pts([(68, y + 6.5), (78, y), (112, y),
                          (112, y + 13), (78, y + 13)]), fill=bar_color)


def submark_png(name, size, c_color, bar_color, background=None):
    img = Image.new("RGBA", (size, size), background or (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = size * 0.06 if background else 0
    draw_mark(draw, pad, pad, (size - 2 * pad) / 120, c_color, bar_color)
    img.save(OUT / name)
    print(name, img.size)


def primary_png(name, word, hive, labs, c_color, bar_color, width=1560):
    height = round(width * 120 / 520)
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    s = width / 520
    draw_mark(draw, 0, 0, s, c_color, bar_color)
    f_main = font(round(52 * s))
    x, y = 142 * s, 14 * s
    draw.text((x, y), "CODEX ", font=f_main, fill=word)
    x += draw.textlength("CODEX ", font=f_main)
    draw.text((x, y), "HIVE", font=f_main, fill=hive)
    draw.text((145 * s, 74 * s), "L A B S", font=font(round(17 * s)), fill=labs)
    img.save(OUT / name)
    print(name, img.size)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    primary_png("logo-primary.png", STEEL, AMBER, MUTED, STEEL, AMBER)
    primary_png("logo-primary-light.png", GRAPHITE, DEEP, (84, 89, 97, 255),
                GRAPHITE, AMBER)
    primary_png("logo-mono-black.png", BLACK, BLACK, BLACK, BLACK, BLACK)
    primary_png("logo-mono-white.png", WHITE, WHITE, WHITE, WHITE, WHITE)
    submark_png("submark.png", 512, STEEL, AMBER)
    submark_png("submark-light.png", 512, GRAPHITE, AMBER)
    submark_png("submark-mono-black.png", 512, BLACK, BLACK)
    submark_png("submark-mono-white.png", 512, WHITE, WHITE)
    for size in (16, 32, 48, 180, 192, 512):
        submark_png(f"favicon-{size}.png", size, STEEL, AMBER, background=INK)
    ico = Image.new("RGBA", (256, 256), INK)
    draw_mark(ImageDraw.Draw(ico), 15, 15, 226 / 120, STEEL, AMBER)
    ico.save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("favicon.ico", ico.size)


if __name__ == "__main__":
    main()
