"""Apply the shared divisions navigation to every page that uses the shared site header.

Desktop: single-row bar with division dropdowns (Academy, Games, Media, Publishing, Projects),
About, and the Services button. Phone/tablet (<=1100px): the same groups become accordions
inside the 248px drawer. Behaviour lives in docs/assets/cohesion/cohesion.js.
"""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent / "docs"

# (label, key, items[(label, href, extra attrs)], pages where the division is current, {page: item href marked current})
DIVISIONS = [
    ("Academy", "academy", [
        ("Hive Academy", "https://academy.codex-hive.com/", ""),
        ("Hive Scribe", "https://scribe.codex-hive.com/", ""),
        ("Scripture Atlas", "https://atlas.codex-hive.com/", ""),
        ("Hive-Babble", "https://babble.codex-hive.com/", ""),
        ("Hive Astra", "https://astra.codex-hive.com/", ""),
        ("Rosetta Logos", "https://academy.codex-hive.com/modules/rosetta-logos/", ""),
    ], set(), {}),
    ("Games", "games", [
        ("Interactive &amp; Games", "/interactive/", ""),
        ("Play Skyborne", "https://skyborne-valmere.codexhivelabs.chatgpt.site/", ' target="_blank" rel="noopener noreferrer"'),
    ], {"interactive"}, {"interactive": "/interactive/"}),
    ("Media", "media", [
        ("Media hub", "/media/", ""),
        ("Podcasts", "/podcasts/", ""),
        ("Music", "/music/", ""),
        ("World News", "https://newz.codex-hive.com/", ""),
    ], {"media", "music", "podcasts"}, {"media": "/media/", "music": "/music/", "podcasts": "/podcasts/"}),
    ("Publishing", "publishing", [
        ("Journal", "/blog/", ""),
        ("Fractal Codex", "/intro/", ""),
    ], {"blog", "intro"}, {"blog": "/blog/", "intro": "/intro/"}),
    ("Projects", "projects", [
        ("All Projects", "/apps/", ""),
        ("Earth Resonance Observatory", "https://ero.codex-hive.com/", ""),
        ("HiveLens", "/hivelens/", ""),
        ("Daphnis Wake", "/daphnis-wake/", ""),
        ("FractalFS", "/fractalfs/", ""),
    ], {"apps", "apps-1", "fractalfs", "daphnis-wake", "technology-stack-draft", "hivelens", "hive-health-core", "rules-for-use"},
       {"apps": "/apps/", "hivelens": "/hivelens/", "daphnis-wake": "/daphnis-wake/", "fractalfs": "/fractalfs/"}),
]
PLAIN = [("About", "/about/", {"about"})]
ACTION = ("Services", "/audit/", {"audit"})

NAV = re.compile(r'(<nav class="site-nav" id="site-nav" aria-label="Main">).*?(</nav>)', re.S)
STYLE = '<link rel="stylesheet" href="/assets/hub/hub.css?v=5">'
CHEVRON = '<span class="nav-chevron" aria-hidden="true"></span>'


def render(page: str) -> str:
    out = []
    for label, key, items, pages, current_items in DIVISIONS:
        panel = f"nav-menu-{key}"
        current = ' data-current="true"' if page in pages else ""
        out.append(f'      <div class="nav-group" data-nav-group{current}>')
        out.append(f'        <button class="nav-group-toggle" type="button" aria-expanded="false" aria-controls="{panel}">{label}{CHEVRON}</button>')
        out.append(f'        <ul class="nav-dropdown" id="{panel}">')
        for text, href, extra in items:
            cur = ' aria-current="page"' if current_items.get(page) == href else ""
            out.append(f'          <li><a href="{href}"{extra}{cur}>{text}</a></li>')
        out.append("        </ul>")
        out.append("      </div>")
    for label, href, pages in PLAIN:
        cur = ' aria-current="page"' if page in pages else ""
        out.append(f'      <a href="{href}"{cur}>{label}</a>')
    label, href, pages = ACTION
    cur = ' aria-current="page"' if page in pages else ""
    out.append(f'      <a href="{href}" class="btn hub-nav-action"{cur}>{label}</a>')
    return "\n".join(out)


def apply(path: Path) -> bool:
    html = path.read_text(encoding="utf-8")
    if not NAV.search(html):
        return False

    page = path.relative_to(ROOT).parts[0]
    body = render(page)
    updated = NAV.sub(lambda match: f"{match[1]}\n" + body + f"\n    {match[2]}", html, count=1)
    if "hub/hub.css" not in updated:
        updated = updated.replace("</head>", f"{STYLE}</head>", 1)
    if updated != html:
        path.write_text(updated, encoding="utf-8", newline="\n")
    return True


if __name__ == "__main__":
    count = sum(apply(path) for path in ROOT.rglob("*.html"))
    print(f"Shared navigation applied to {count} pages")
