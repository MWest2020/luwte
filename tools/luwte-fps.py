#!/usr/bin/env python3
"""Luwte's speed: frames per second of every scene in headless Chromium with the CPU slowed 4 times (CDP
Emulation.setCPUThrottlingRate), as a stand-in for a cheap tablet, on a tablet (1180x820, dpr 2) and a phone (390x844,
dpr 3), both touch. Follows Bazibo's tools/rusttafel-fps.py (MIT, same maker). The app itself (web/ served here, ?test),
each moment measured over SECONDS by the app's own frame clock (window.__luwte.stats(): requestAnimationFrame timestamps
and the script's time in each frame), always with hands moving:

  water  rings (three hands touching and moving), scan (one-switch scanning, a press every second, fish following)
  zand   rake (two hands raking), scan (switch presses raking arcs round the stones)
  licht  hold (two hands held and moving, the lights following), scan (switch presses drawing the lights)
  wind   sweep (two hands sweeping through the grass), scan (switch presses sending gusts)
  klank  slide (two hands sliding over the tone bars: a note, a bar's light and rings at every bar they come to), scan
         (switch presses playing the ringed bar)
  strooien  pour (two hands pouring sand and moving: two streams falling, heaping, sliding, the layer drawn again round
         them), scan (switch presses pouring a short stream from the ringed spout)
  geluiden tap (two hands touching animal after animal: a call, a light and a lift each), scan (switch presses calling
         the ringed animal)
  every scene: fingers (v2: five fingers drawn together, each answering on its own: five grooves, rings, clusters, gusts)
  water, licht, wind, klank: idle (v3: what moves by itself with nobody touching: fish and reeds, breathing lights, the breeze,
                       leaves and the dragonfly; Klank, Strooien and Geluiden: nothing, they sleep once still)

    uv run --with playwright python tools/luwte-fps.py [--rate 4] [--seconds 3] [--calibrate]

--calibrate: this host is shared and its speed varies with the load; Bazibo's measurements were made when the fixed JS
loop took about 82 ms unthrottled (so 330 ms at 4x). With --calibrate the throttling rate is chosen so that the loop
takes those 330 ms again (rate = 4 x 82 / the loop's unthrottled time, at most 4): the same absolute stand-in for a
cheap tablet however busy the host is. Without it, the plain 4x of the host as it is.

Prints one line per screen, scene and moment, and a Markdown table. Not part of CI.
"""
import argparse
import functools
import http.server
import json
import math
import os
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
CHROME = os.environ.get("CHROME")
CALIB = "(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 2e7; i++) x = (x + i * 7) % 1000003; return performance.now() - t + (x < 0 ? 1 : 0); })()"
SCREENS = (("tablet 1180x820", 1180, 820, 2), ("phone 390x844", 390, 844, 3))
HOOK = "window.__luwte"
REF_MS = 82  # Bazibo's fixed JS loop, unthrottled, when its Rusttafel was measured (docs/plans/designs-2026-12.md there)
CALIBRATE = False
RATE = 4.0
ONLY = None  # --only <scene>: measure one scene
PALETTE = None
STRIP = False


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def touch(cdp, kind, pts):
    cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": k + 1} for k, (x, y) in enumerate(pts)]})


def moving(page, cdp, w, h, starts, seconds, path):
    pts = [(fx * w, fy * h) for fx, fy in starts]
    touch(cdp, "touchStart", pts)
    page.wait_for_timeout(100)
    page.evaluate(f"{HOOK}.resetStats()")
    for k in range(int(seconds * 20)):
        touch(cdp, "touchMove", [(x + path(k, i)[0], y + path(k, i)[1]) for i, (x, y) in enumerate(pts)])
        page.wait_for_timeout(50)
    out = page.evaluate(f"{HOOK}.stats()")
    touch(cdp, "touchEnd", [])
    page.wait_for_timeout(150)
    return out


def switching(page, seconds):
    page.evaluate(f"{HOOK}.resetStats()")
    for _ in range(int(seconds)):
        page.keyboard.press("Space")
        page.wait_for_timeout(1000)
    return page.evaluate(f"{HOOK}.stats()")


def start(page, url, scene):
    # v4: --palette puts the scene under a colour filter, --strip plays it as the first step of a sequence (its strip shown)
    extra = {"palette": PALETTE} if PALETTE else {}
    if STRIP:
        extra["seq"] = {"on": True, "steps": [{"scene": scene, "min": 20}, {"scene": "zand" if scene != "zand" else "water", "min": 5}, {"scene": "licht" if scene != "licht" else "wind", "min": 5}]}
    page.evaluate("([s, x]) => localStorage.setItem('luwte.v1', JSON.stringify({device: {profile: 'maan', started: true, setup: true}, profiles: {maan: {scene: s, access: 'schakelaar', scanSeconds: 1.5, motion: 'normaal', busy: 'meer', ...x}}}))", [scene, extra])
    page.goto(url)
    page.wait_for_selector("html[data-ready='1']")
    page.wait_for_timeout(500)


def run(rate, seconds):
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(WEB)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/index.html?test"
    rows = []
    sway = lambda amp: (lambda k, i: (amp * math.sin(k / 6 + i), amp * 0.4 * math.cos(k / 9 + i)))
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME) if CHROME else p.chromium.launch()
        for name, w, h, dpr in SCREENS:
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, is_mobile=w < 1000, has_touch=True, locale="nl-NL")
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url)
            cdp = ctx.new_cdp_session(page)
            calib = min(page.evaluate(CALIB) for _ in range(3))
            if CALIBRATE:
                rate = max(1.0, min(RATE, RATE * REF_MS / calib))
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": rate})
            print(f"{name}: a fixed JS loop takes {calib:.0f} ms unthrottled, {page.evaluate(CALIB):.0f} ms at {rate:.2f}x")
            out = []
            plan = {
                "water": ("rings", lambda: moving(page, cdp, w, h, [(0.25, 0.3), (0.7, 0.4), (0.5, 0.75)], seconds, sway(90))),
                "zand": ("rake", lambda: moving(page, cdp, w, h, [(0.2, 0.3), (0.6, 0.6)], seconds, lambda k, i: (min(w, h) * 0.3 * math.sin(k / 10 + i), min(w, h) * 0.15 * math.sin(k / 7)))),
                "licht": ("hold", lambda: moving(page, cdp, w, h, [(0.3, 0.7), (0.7, 0.6)], seconds, sway(60))),
                "wind": ("sweep", lambda: moving(page, cdp, w, h, [(0.2, 0.7), (0.6, 0.75)], seconds, lambda k, i: (w * 0.25 * math.sin(k / 8 + i), 20 * math.sin(k / 5)))),
                "klank": ("slide", lambda: moving(page, cdp, w, h, [(0.3, 0.4), (0.7, 0.6)], seconds, lambda k, i: ((w * 0.25 * math.sin(k / 6 + i), 20 * math.sin(k / 5)) if w >= h else (20 * math.sin(k / 5), h * 0.25 * math.sin(k / 6 + i))))),
                "strooien": ("pour", lambda: moving(page, cdp, w, h, [(0.3, 0.2), (0.7, 0.3)], seconds, lambda k, i: (w * 0.15 * math.sin(k / 30 + i), 10 * math.sin(k / 9)))),
                "geluiden": ("tap", lambda: moving(page, cdp, w, h, [(0.25, 0.3), (0.6, 0.75)], seconds, lambda k, i: ((w * 0.35 * math.sin(k / 12 + i), h * 0.1 * math.sin(k / 9)) if w >= h else (w * 0.2 * math.sin(k / 12 + i), h * 0.35 * math.sin(k / 9 + i))))),
            }
            for scene, (moment, run_it) in plan.items():
                if ONLY and scene != ONLY:
                    continue
                start(page, url, scene)
                out.append((scene, moment, run_it()))
                start(page, url, scene)
                five = [(0.2 + 0.09 * i, 0.55 + 0.04 * (i % 2)) for i in range(5)]
                out.append((scene, "fingers", moving(page, cdp, w, h, five, seconds, lambda k, i: (min(w, h) * 0.25 * math.sin(k / 10), min(w, h) * 0.08 * math.sin(k / 7)))))
                out.append((scene, "scan", switching(page, seconds)))
                if scene not in ("zand", "strooien"):
                    # v3: what moves by itself, nobody touching (Zand sleeps then: no frames to count)
                    start(page, url, scene)
                    page.evaluate(f"{HOOK}.resetStats()")
                    page.wait_for_timeout(int(seconds * 1000))
                    out.append((scene, "idle", page.evaluate(f"{HOOK}.stats()")))
            for scene, moment, s in out:
                print(f"{name:16} {scene:6} {moment:6} {s['fps']:5.1f} fps  frame gap p95 {s['gapP95']:5.1f} max {s['gapMax']:5.1f} ms  work {s['costAvg']:4.1f} ms (p95 {s['costP95']:4.1f}, max {s['costMax']:4.1f})  frames {s['frames']}")
                rows.append((name, scene, moment, s))
            if errors:
                print(f"{name}: page errors {errors[:3]}")
            ctx.close()
        browser.close()
    httpd.shutdown()
    print("\n| Screen | Scene | Moment | fps | frame gap p95 / max | work per frame avg / p95 / max |\n| --- | --- | --- | --- | --- | --- |")
    for name, scene, moment, s in rows:
        print(f"| {name} | {scene} | {moment} | {s['fps']:.0f} | {s['gapP95']:.0f} / {s['gapMax']:.0f} ms | {s['costAvg']:.1f} / {s['costP95']:.1f} / {s['costMax']:.1f} ms |")
    return rows


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--rate", type=float, default=4)
    a.add_argument("--seconds", type=float, default=3)
    a.add_argument("--calibrate", action="store_true")
    a.add_argument("--only", choices=["water", "zand", "licht", "wind", "klank", "strooien", "geluiden"])
    a.add_argument("--palette", choices=["grijs", "gedempt", "kleur", "rijk"], help="v4: the scene's colours (a filter over the stage)")
    a.add_argument("--strip", action="store_true", help="v4: play the scene as a sequence's first step, its strip shown")
    args = a.parse_args()
    PALETTE = args.palette
    STRIP = args.strip
    ONLY = args.only
    CALIBRATE = args.calibrate
    RATE = args.rate
    run(args.rate, args.seconds)
