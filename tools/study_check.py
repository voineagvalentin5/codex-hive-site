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
    check(page.locator("#caseDock").count() == 1, "case dock present")
    if width <= 700:
        folder = page.locator("[data-name='Case file']").bounding_box()
        journal = page.locator("[data-name='Journal']").bounding_box()
        check(bool(folder) and folder["x"] >= -2 and folder["x"] + folder["width"] <= width + 2, "case folder on screen")
        check(bool(journal) and journal["x"] >= -2 and journal["x"] + journal["width"] <= width + 2, "journal on screen")
        check(page.locator("#caseDock").is_visible(), "case dock visible")
    page.screenshot(path=str(SHOTS / f"desk-{tag}.png"), full_page=False)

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
        last = pills.nth(5).bounding_box()
        check(bool(last) and last["y"] < height, "inquiry nav shows step 6")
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
    check(page.locator("#atlas").get_attribute("href") == "https://atlas.codex-hive.com/#journey-abraham", "Atlas deep link")
    page.screenshot(path=str(SHOTS / f"abraham-moriah-{tag}.png"))

    # Abraham note -> Study journal
    page.goto(BASE + "/study/abraham/#ur", wait_until="networkidle")
    page.locator("#journal").evaluate("el => el.open = true")
    page.locator("#note").fill("Ur note from check")
    page.wait_for_timeout(150)
    page.goto(BASE + "/study/#notes", wait_until="networkidle")
    page.wait_for_selector("#modal[open]")
    journal = page.locator("#body").inner_text()
    check("Ur note from check" in journal or "Abraham" in journal, "Abraham note in Study journal")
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
