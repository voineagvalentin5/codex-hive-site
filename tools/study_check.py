#!/usr/bin/env python3
"""Headless checks for The Study. Serves docs/ and drives Chrome."""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
PORT = int(os.environ.get("STUDY_CHECK_PORT", "8765"))
BASE = f"http://127.0.0.1:{PORT}"
SHOTS = Path(os.environ.get("STUDY_SHOTS", "/tmp/study-shots"))
VIEWPORTS = [(1280, 800), (390, 844), (360, 640)]
ANSWERS = {
    4: 1,  # Pilate: office
    0: 0,  # Tacitus: execution
    1: 1,  # Josephus: James
    6: 1,  # P52: surviving copy
    5: 0,  # Ossuary: name not conclusive
    7: 0,  # Nail: Yehohanan
    2: 1,  # Pliny: examination
    3: 0,  # Paul: appearance
}
SEQUENCE = [4, 0, 1, 6, 5, 7, 2, 3]
STOPS = ["ur", "call", "egypt", "stars", "hagar", "names", "isaac", "moriah"]


def wait_http(url: str, timeout: float = 15) -> None:
    start = time.time()
    while time.time() - start < timeout:
        try:
            urllib.request.urlopen(url, timeout=1)
            return
        except Exception:
            time.sleep(0.15)
    raise SystemExit(f"server did not start: {url}")


def main() -> int:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("playwright is required: pip install playwright", file=sys.stderr)
        return 2

    SHOTS.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1", "--directory", str(DOCS)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    failures: list[str] = []
    try:
        wait_http(BASE + "/study/")
        with sync_playwright() as p:
            chrome = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
            launch = {"headless": True, "args": ["--no-sandbox", "--disable-gpu"]}
            if chrome:
                launch["executable_path"] = chrome
            engine = os.environ.get("STUDY_ENGINE", "chromium")
            if engine == "webkit":
                browser = p.webkit.launch(headless=True)
            else:
                browser = p.chromium.launch(**launch)
            for w, h in VIEWPORTS:
                failures.extend(run_viewport(browser, w, h))
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=3)
        except subprocess.TimeoutExpired:
            server.kill()

    if failures:
        print("FAILED")
        for item in failures:
            print(" -", item)
        return 1
    print("PASSED", len(VIEWPORTS), "viewports")
    return 0


def run_viewport(browser, width: int, height: int) -> list[str]:
    fails: list[str] = []
    context = browser.new_context(viewport={"width": width, "height": height})
    page = context.new_page()
    console: list[str] = []
    missing: list[str] = []
    page.on("console", lambda msg: console.append(f"{msg.type}: {msg.text}") if msg.type == "error" else None)
    page.on("pageerror", lambda err: console.append(f"pageerror: {err}"))
    page.on("response", lambda res: missing.append(f"{res.status} {res.url}") if res.status >= 400 else None)

    def check(cond: bool, msg: str) -> None:
        if not cond:
            fails.append(f"{width}x{height}: {msg}")

    tag = f"{width}x{height}"

    # Desk
    page.goto(BASE + "/study/", wait_until="networkidle")
    page.wait_for_timeout(400)
    check("Case File 01" in page.locator("h1").inner_text(), "desk title")
    check(page.locator("#casePick").count() == 1, "case switcher present")
    if width <= 700:
        check(page.locator("#casePick").is_visible(), "case switcher visible")
        header = page.locator("header").bounding_box()
        footer = page.locator("footer").bounding_box()
        scene = page.locator("#scene").bounding_box()
        check(bool(header) and header["height"] <= 64, f"compact phone header ({header})")
        if header and footer and scene:
            gap = footer["y"] - (header["y"] + header["height"])
            check(scene["height"] >= gap * 0.86, f"desk fills phone height ({scene['height']:.0f} of {gap:.0f})")
        check(page.locator("#casePick").bounding_box()["y"] < 70, "case switcher in the top bar")
        bg = page.locator("#casePick").evaluate("el => getComputedStyle(el).backgroundColor")
        check(bg not in ("rgb(255, 255, 255)", "rgba(255, 255, 255, 1)", "white"), f"case switcher stays dark ({bg})")
        folder = page.locator("[data-name='Case file']").bounding_box()
        check(bool(folder) and folder["x"] < width and folder["x"] + folder["width"] > 0 and folder["y"] < height, "case folder hotspot on screen")
    page.screenshot(path=str(SHOTS / f"desk-{tag}.png"), full_page=False)
    for name, src in (("Map", "objects/map.webp"), ("Journal", "objects/journal.webp")):
        prop = page.locator(f"[data-name='{name}']")
        img = prop.locator("img.whole")
        check(img.count() == 1, f"{name} desk object uses a complete image")
        check(src in (img.get_attribute("src") or ""), f"{name} image path")
        check("desk.jpg" not in prop.inner_html(), f"{name} is not a desk.jpg crop")
        loaded = img.evaluate("el => el.complete && el.naturalWidth >= 400 && el.naturalHeight >= 400")
        check(bool(loaded), f"{name} complete image loaded")
        tag_el = prop.locator(".aiArt")
        check(tag_el.count() == 1 and tag_el.inner_text().strip() == "AI art", f"{name} desk tag is AI art")
        check("AI illustration" not in prop.inner_text(), f"{name} desk has no banner label")
        tag_box = tag_el.bounding_box()
        prop_box = prop.bounding_box()
        font_px = tag_el.evaluate("el => parseFloat(getComputedStyle(el).fontSize)")
        check(9 <= font_px <= 10, f"{name} desk tag is 9–10px ({font_px})")
        if tag_box and prop_box:
            check(tag_box["x"] >= prop_box["x"] - 1 and tag_box["y"] >= prop_box["y"] - 1 and tag_box["x"] + tag_box["width"] <= prop_box["x"] + prop_box["width"] + 1 and tag_box["y"] + tag_box["height"] <= prop_box["y"] + prop_box["height"] + 1, f"{name} desk tag stays inside the object")
            check(tag_box["x"] + tag_box["width"] / 2 > prop_box["x"] + prop_box["width"] * 0.55, f"{name} desk tag sits on the right")
            check(tag_box["y"] + tag_box["height"] / 2 > prop_box["y"] + prop_box["height"] * 0.55, f"{name} desk tag sits on the bottom")
    overlaps = page.evaluate(
        """() => {
          const props = [...document.querySelectorAll('.prop')];
          const labels = [...document.querySelectorAll('.prop .aiNote, .prop .aiArt, .prop .exTag, .prop .stamp, .prop .place')];
          const hits = [];
          for (const label of labels) {
            const a = label.getBoundingClientRect();
            const owner = label.closest('.prop');
            for (const prop of props) {
              if (prop === owner) continue;
              const b = prop.getBoundingClientRect();
              const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (ox > 1 && oy > 1) hits.push((label.textContent || '').trim() + ' overlaps ' + (prop.dataset.name || 'prop'));
            }
          }
          const map = document.querySelector("[data-name='Map']")?.getBoundingClientRect();
          const journal = document.querySelector("[data-name='Journal']")?.getBoundingClientRect();
          if (map && journal) {
            const ox = Math.min(map.right, journal.right) - Math.max(map.left, journal.left);
            const oy = Math.min(map.bottom, journal.bottom) - Math.max(map.top, journal.top);
            if (ox > 1 && oy > 1) hits.push('Map overlaps Journal');
          }
          return hits;
        }"""
    )
    check(not overlaps, "desk labels stay off neighbouring objects: " + "; ".join(overlaps[:6]))
    page.evaluate("() => { for (let i = 0; i < 8; i++) zoom(0.8); }")
    page.wait_for_timeout(80)
    zoomed = page.evaluate(
        """() => {
          const props = [...document.querySelectorAll('.prop')];
          const labels = [...document.querySelectorAll('.prop .aiNote, .prop .aiArt, .prop .exTag, .prop .stamp, .prop .place')];
          const hits = [];
          for (const label of labels) {
            const a = label.getBoundingClientRect();
            const owner = label.closest('.prop');
            for (const prop of props) {
              if (prop === owner) continue;
              const b = prop.getBoundingClientRect();
              const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (ox > 1 && oy > 1) hits.push((label.textContent || '').trim() + ' overlaps ' + (prop.dataset.name || 'prop'));
            }
          }
          return hits;
        }"""
    )
    check(not zoomed, "zoomed-out desk labels stay off neighbouring objects: " + "; ".join(zoomed[:6]))
    page.evaluate("() => reset()")
    page.wait_for_timeout(80)
    if width <= 700:
        page.locator("[data-name='Case file']").click()
        page.wait_for_selector("#modal[open]")
        check(page.locator("#modal[open]").count() == 1, "case folder hotspot opens")
        page.go_back()
        page.wait_for_timeout(200)
        check(page.locator("#modal[open]").count() == 0, "Back closes case folder")

    # Open clue, Back closes it
    page.locator("#trail").click()
    page.wait_for_selector("#modal[open]")
    check("e4" in page.url or page.locator("#modal[open]").count() == 1, "clue opened")
    page.go_back()
    page.wait_for_timeout(250)
    check(page.locator("#modal[open]").count() == 0, "Back closes clue")
    check("/study" in page.url, "Back stays in The Study")

    # Solve first clue and compare counters
    page.locator("#trail").click()
    page.wait_for_selector("#choices")
    page.locator("#choices .row").nth(ANSWERS[4]).click()
    page.wait_for_timeout(200)
    trail = page.locator("#trail").inner_text()
    check("1/8" in trail, f"desk counter after solve ({trail})")
    if width > 900:
        dossier = page.locator("#dossier small").inner_text()
        check("1/8" in dossier, f"dossier counter after solve ({dossier})")
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(300)
    trail = page.locator("#trail").inner_text()
    check("1/8" in trail, f"desk counter after reload ({trail})")

    # Case index
    page.goto(BASE + "/study/#index", wait_until="networkidle")
    page.wait_for_selector("#modal[open]")
    body = page.locator("#body").inner_text()
    low = body.lower()
    check("part b" in low and "the record" in low and "the verdict" in low, "Part B visible")
    check("follow the evidence" in low, "Yeshua intro")
    page.screenshot(path=str(SHOTS / f"case-{tag}.png"))

    # Inquiry steps
    page.goto(BASE + "/study/inquiry.html", wait_until="networkidle")
    check(page.locator("a.study-back").count() == 1, "inquiry back link")
    check("SCRIBE" not in page.content(), "SCRIBE label removed")
    check("Who Was Yeshua of Nazareth?" in page.locator("h1").inner_text(), "inquiry H1")
    for n in range(1, 7):
        page.goto(BASE + f"/study/inquiry.html#step-{n}", wait_until="networkidle")
        page.wait_for_timeout(150)
        check(page.locator(f"#step-{n}").count() == 1, f"inquiry step {n}")
        label = page.locator(f"#step-{n} .step-label").inner_text()
        check(label.lower().startswith(f"step 0{n}"), f"step label {n}: {label}")
    if width <= 700:
        pills = page.locator(".nav-pill")
        check(pills.count() == 6, "six inquiry pills")
        nav = page.locator(".nav-pills").bounding_box()
        check(bool(nav) and nav["height"] <= 48, f"inquiry nav is one row ({nav})")
        bar = page.locator(".topbar").bounding_box()
        check(bool(bar) and bar["height"] <= 110, f"inquiry phone header stays compact ({bar})")
        pills.nth(5).scroll_into_view_if_needed()
        page.goto(BASE + "/study/inquiry.html#step-6", wait_until="networkidle")
        page.wait_for_timeout(200)
        heading = page.locator("#step-6 .step-label").bounding_box()
        bar = page.locator(".topbar").bounding_box()
        check(bool(heading) and bool(bar) and heading["y"] >= bar["y"] + bar["height"] - 2, "step heading clears sticky nav")
    page.goto(BASE + "/study/inquiry.html#step-6", wait_until="networkidle")
    page.locator(".q-btn[data-val='exploring']").click()
    saved = page.evaluate("() => localStorage.getItem('studyInquiry')")
    check(bool(saved) and "exploring" in saved, "inquiry verdict saved")
    page.reload(wait_until="networkidle")
    check(page.locator(".q-btn[data-val='exploring'].active").count() == 1, "inquiry verdict restored")
    page.screenshot(path=str(SHOTS / f"inquiry-{tag}.png"))

    # Abraham scenes
    for stop in STOPS:
        page.goto(BASE + f"/study/abraham/#{stop}", wait_until="networkidle")
        page.wait_for_timeout(200)
        check(page.locator("#title").inner_text() != "", f"abraham {stop}")
        if width <= 510:
            check(page.locator("#count").is_visible(), "abraham counter visible")
            check("/ 08" in page.locator("#count").inner_text(), "abraham counter text")
    page.goto(BASE + "/study/abraham/#moriah", wait_until="networkidle")
    page.wait_for_timeout(250)
    onward = page.locator("#onward").inner_text()
    check("The Lord Will Provide" in onward, "Moriah closing")
    check("Case File 01" in onward, "Moriah onward")
    if width <= 700:
        page.locator("#onward").scroll_into_view_if_needed()
        step = page.locator("#step").bounding_box()
        panel = page.locator("#onward").bounding_box()
        check(bool(step) and bool(panel) and panel["y"] >= step["y"] + step["height"] - 1, "closing block sits below scene text")
        check(page.locator("#onward").evaluate("el => getComputedStyle(el).position") == "static", "closing block is not an overlay")
    check(page.locator("#atlas").get_attribute("href") == "https://atlas.codex-hive.com/#journey-abraham", "Atlas deep link")
    page.evaluate("() => window.scrollTo(0, 0)")
    page.wait_for_timeout(100)
    page.screenshot(path=str(SHOTS / f"abraham-moriah-{tag}.png"))
    if width <= 700:
        page.locator("#onward").scroll_into_view_if_needed()
        page.screenshot(path=str(SHOTS / f"abraham-onward-{tag}.png"))

    # Abraham note -> Study journal
    page.goto(BASE + "/study/abraham/#ur", wait_until="networkidle")
    page.locator("#journal").evaluate("el => el.open = true")
    page.locator("#note").fill("Ur note from check")
    page.wait_for_timeout(150)
    page.goto(BASE + "/study/#notes", wait_until="networkidle")
    page.wait_for_selector("#modal[open]")
    journal = page.locator("#body").inner_text()
    check("Ur note from check" in journal or "Abraham" in journal, "Abraham note in Study journal")
    journal_img = page.locator("#deskJournal img")
    check(journal_img.count() == 1, "open journal shows the whole journal")
    check(bool(journal_img.evaluate("el => el.complete && el.naturalWidth >= 400")), "open journal image loaded")
    check("desk.jpg" not in page.locator("#deskJournal").inner_html(), "open journal is not a desk crop")
    check("AI illustration" in page.locator("#deskJournal").inner_text(), "open journal AI label")
    page.screenshot(path=str(SHOTS / f"journal-{tag}.png"))

    # Old storage survives migration
    page.evaluate(
        """() => {
          localStorage.clear();
          localStorage.setItem('yeshuaDesk', JSON.stringify({notes:'legacy desk note', field:{solved:[4], entries:[], marks:[], position:{}, volume:3, site:0}}));
          localStorage.setItem('study-abraham-moriah', 'legacy Moriah note');
          localStorage.setItem('study-abraham-discover-v1', JSON.stringify([0,1]));
        }"""
    )
    page.goto(BASE + "/study/?migrated=1#notes", wait_until="networkidle")
    page.wait_for_timeout(300)
    migrated = page.evaluate("() => localStorage.getItem('studyJournal') || ''")
    desk = page.evaluate("() => localStorage.getItem('yeshuaDesk') || ''")
    check("legacy Moriah note" in migrated or "legacy Moriah note" in desk, "Abraham legacy note migrated")
    check("legacy desk note" in desk, "desk legacy notes kept")
    check(page.evaluate("() => localStorage.getItem('study-abraham-discover-v1')") == "[0,1]", "discover trail kept")

    # Lab crop check
    page.goto(BASE + "/study/#lab", wait_until="networkidle")
    page.wait_for_timeout(400)
    if width <= 700:
        wave = page.locator("[data-name='Wave tank']").bounding_box()
        geo = page.locator("[data-name='Geometry']").bounding_box()
        check(bool(wave) and wave["x"] >= -2 and wave["x"] + wave["width"] <= width + 2, "Wave tank on screen")
        check(bool(geo) and geo["x"] >= -2 and geo["x"] + geo["width"] <= width + 2, "Geometry on screen")

    # Remaining case pages
    for key in ["books", "map"]:
        page.goto(BASE + f"/study/#{key}", wait_until="networkidle")
        page.wait_for_timeout(200)
        check(page.locator("#modal[open]").count() == 1, f"open {key}")
    map_img = page.locator("#deskMap img")
    check(map_img.count() == 1, "open map shows the whole map")
    check(bool(map_img.evaluate("el => el.complete && el.naturalWidth >= 400")), "open map image loaded")
    check("desk.jpg" not in page.locator("#deskMap").inner_html(), "open map is not a desk crop")
    check("AI illustration" in page.locator("#deskMap").inner_text(), "open map AI label")
    hist = page.locator(".historyMap img")
    check(hist.count() == 1, "historical map present")
    page.locator(".historyMap").evaluate("el => el.open = true")
    check(bool(hist.evaluate("el => el.complete && el.naturalWidth >= 400")), "historical map loaded")
    page.goto(BASE + "/study/", wait_until="networkidle")
    page.evaluate("() => go('library')")
    page.wait_for_timeout(200)
    check(page.locator("#modal[open]").count() == 1, "open library")

    real_missing = [m for m in missing if "/favicon.ico" not in m]
    check(not console, "console errors: " + "; ".join(console[:6]))
    check(not real_missing, "404s: " + "; ".join(real_missing[:8]))
    context.close()
    print(tag, "ok" if not fails else "issues", len(fails))
    return fails


if __name__ == "__main__":
    raise SystemExit(main())
