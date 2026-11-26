"""Check input, wall contact, camera clearance and the three graphics profiles."""

import json
import os
import sys
import math
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser_test import WALK
from qa_services import services, ROOT


def camera_journey(page, canvas):
    def walk(x, z):
        page.evaluate(WALK, [x, z])

    def drag(dx, dy):
        x = 640 - dx / 2
        y = 360 - dy / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + dx, y + dy, steps=10)
        page.mouse.up()
        page.wait_for_timeout(420)

    def distance():
        return float(canvas.get_attribute("data-camera-distance"))

    walk(1.45, 0.65)
    page.wait_for_timeout(1000)
    preferred = float(canvas.get_attribute("data-zoom"))
    assert abs(distance() - preferred) < 0.16
    facing = canvas.get_attribute("data-facing")
    for sector in ("E", "S", "W", "N"):
        drag(524, 0)
        assert page.locator("#direction").inner_text().startswith(sector + " "), sector
        assert canvas.get_attribute("data-facing") == facing
    drag(0, 500)
    assert abs(float(canvas.get_attribute("data-pitch")) - 1.1) < 0.01
    drag(0, -500)
    drag(0, -300)
    assert abs(float(canvas.get_attribute("data-pitch")) + 0.45) < 0.01
    drag(0, 332)
    page.mouse.wheel(0, 120)
    page.wait_for_timeout(600)
    assert distance() > preferred + 0.25
    page.mouse.wheel(0, -120)
    drag(524, 0)
    before = page.locator("#position").inner_text()
    page.keyboard.down("w")
    page.wait_for_timeout(450)
    page.keyboard.up("w")
    page.wait_for_timeout(220)
    def coords(text):
        a, b = text.removeprefix("E ").split("N ")
        return float(a), float(b)
    x, z = coords(before)
    xx, zz = coords(page.locator("#position").inner_text())
    assert xx > x + 0.7 and abs(zz - z) < 0.25
    assert abs(math.sin(float(canvas.get_attribute("data-facing")))) > 0.9
    drag(-524, 0)
    walk(1.4, -3.8)
    walk(0.65, -5.8)
    walk(0, -8.55)
    walk(0, -9.7)
    page.wait_for_timeout(700)
    indoor = distance()
    assert 0.8 < indoor < preferred - 1.5, indoor
    # Sample the actual rendered camera in ship coordinates across a full indoor orbit.
    page.evaluate("""() => {window.roomSamples=[];window.roomInterval=setInterval(()=>{
        const p=document.querySelector('#world').dataset.cameraLocal.split(',').map(Number);
        window.roomSamples.push(p)},55)}""")
    for i in range(8):
        drag(262, 110 if i == 2 else -110 if i == 5 else 0)
    samples = page.evaluate("() => {clearInterval(window.roomInterval);return window.roomSamples}")
    assert len(samples) > 30
    for x, y, z in samples:
        assert y > 0.10
        if abs(x) < 3.1 and -12.525 < z < -7.475:
            assert y < 2.76, (x, y, z)
        if -12.3 < z < -7.85:
            assert abs(x) < 2.75, (x, y, z)
        assert z > -12.18, (x, y, z)
        if z >= -7.8:
            assert abs(x) < 1.12, (x, y, z)
    page.screenshot(path=str(ROOT / ".runtime/qa/camera-cabin.jpg"), type="jpeg")
    walk(0, -8.55)
    walk(0.65, -5.8)
    walk(1.4, -3.8)
    walk(1.45, 0.65)
    page.wait_for_timeout(1000)
    assert abs(distance() - preferred) < 0.16, distance()
    return {"open_distance": preferred, "cabin_distance": indoor, "restored_distance": distance(),
            "indoor_collision_samples": len(samples)}


def run():
    with services(True) as (_, url), sync_playwright() as p:
        chrome = (
            Path(os.environ.get("PROGRAMFILES", "C:/Program Files"))
            / "Google/Chrome/Application/chrome.exe"
        )
        browser = p.chromium.launch(headless=True, **({"channel": "msedge"} if "--edge" in sys.argv else {"executable_path": str(chrome)}))
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.goto(url)
        page.locator("#enter").click()
        page.locator("#demo").click()
        page.locator("#join button").click()
        for pirate in ["captain", "hunter", "navigator", "shadow", "queen"]:
            page.locator('[data-pirate="' + pirate + '"]').click()
            expect(page.locator('[data-pirate="' + pirate + '"]')).to_have_class("sel")
        page.locator("#choose").click()
        page.set_viewport_size({"width": 390, "height": 740})
        page.emulate_media(reduced_motion="reduce")
        page.locator("#replay").click()
        page.wait_for_function("document.querySelector('#narrator')?.currentTime > 0.15")
        page.evaluate("""() => {
          const voice = document.querySelector('#narrator');
          window.replayVoice = voice;
          window.linesHeard = [voice.currentSrc.split('/').pop()];
          voice.addEventListener('playing', () => window.linesHeard.push(voice.currentSrc.split('/').pop()));
        }""")
        page.locator("#voice").click()
        assert page.locator("#narrator").evaluate("v => v.muted")
        page.locator("#voice").click()
        assert not page.locator("#narrator").evaluate("v => v.muted")
        expect(page.locator('.cinema[data-beat="2"]')).to_be_visible(timeout=23000)
        assert page.locator(".chart-piece").first.evaluate(
            "e => getComputedStyle(e).transitionProperty === 'none'"
        )
        assert page.locator("#story").evaluate("""e => {
            const r = e.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        }""")
        expect(page.locator("#story")).to_contain_text("lost its data", timeout=14000)
        expect(page.locator("#story")).to_contain_text("four digits", timeout=14000)
        expect(page.locator("#sail")).to_be_visible(timeout=14000)
        assert sorted(set(page.evaluate("window.linesHeard"))) == [f"{n}.mp3" for n in range(1, 6)]
        assert page.evaluate("window.replayVoice.paused && !window.replayVoice.getAttribute('src')")
        page.set_viewport_size({"width": 1280, "height": 720})
        page.locator("#sail").click()
        page.wait_for_function("document.querySelector('#narrator')?.currentTime > 0.15")
        page.evaluate("window.firstVoice = document.querySelector('#narrator')")
        page.locator("#skip").click()
        assert page.evaluate("window.firstVoice.paused && !window.firstVoice.getAttribute('src')")
        expect(page.locator("#position")).to_contain_text("E ")
        canvas = page.locator("#world")
        touch = page.context.new_cdp_session(page)
        for kind, points in [
            ("touchStart", [{"x": 250, "y": 320}]),
            ("touchMove", [{"x": 774, "y": 320}]),
            ("touchEnd", []),
        ]:
            touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
        expect(page.locator("#direction")).to_contain_text("90°")
        page.reload()
        page.locator("#enter").click()
        page.locator("#sail").click()
        expect(page.locator("#position")).to_contain_text("E ")
        renderer = canvas.evaluate(
            """c=>{const gl=c.getContext('webgl2')||c.getContext('webgl');const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}"""
        )
        perf = {}
        camera_result = camera_journey(page, canvas)
        # Start the straight-on mast contact check from a precisely north-facing camera.
        page.reload()
        page.locator("#enter").click()
        page.locator("#sail").click()
        expect(page.locator("#position")).to_contain_text("E ")
        for preset in ["Low", "Medium", "High"]:
            page.locator("#settings").click()
            page.locator("#quality").select_option(preset)
            page.locator("#close").click()
            page.wait_for_timeout(1200)
            perf[preset] = page.evaluate(
                """async()=>{const a=[];for(let i=0;i<10;i++){await new Promise(r=>setTimeout(r,180));a.push(Number(document.querySelector('#world').dataset.fps))}return a.sort((x,y)=>x-y)[5]}"""
            )
        # The camera can rise at a mast. Its horizontal reach must end before the timber.
        page.evaluate(WALK, [0, -2.1])
        mast_z = -4.4
        crew_z = float(page.locator("#position").inner_text().split("N ")[1])
        assert float(canvas.get_attribute("data-horizontal-distance")) < crew_z - mast_z - 0.25
        page.keyboard.down("s")
        page.wait_for_timeout(1400)
        page.keyboard.up("s")
        pos = page.locator("#position").inner_text()
        z = float(pos.split("N ")[1])
        assert -4.05 < z < -3.55, pos
        page.keyboard.down("s")
        page.wait_for_timeout(400)
        page.keyboard.up("s")
        assert page.locator("#position").inner_text() == pos
        # Walk clear of the mast and check the camera extends to its requested zoom.
        page.evaluate(WALK, [2.3, -3.6])
        assert float(canvas.get_attribute("data-camera-distance")) > 3.4

        def position():
            return float(page.locator("#position").inner_text().split("N ")[1])

        start = position()
        page.keyboard.down("w")
        page.wait_for_timeout(550)
        page.keyboard.up("w")
        page.wait_for_timeout(120)
        walk = position() - start
        start = position()
        page.keyboard.down("Shift")
        page.keyboard.down("w")
        page.wait_for_timeout(550)
        page.keyboard.up("w")
        page.keyboard.up("Shift")
        page.wait_for_timeout(120)
        run = position() - start
        assert run > walk * 1.25, (walk, run)
        page.locator("#settings").click()
        page.get_by_role("button", name="Controls", exact=True).click()
        page.locator('[data-bind="forward"]').click()
        page.keyboard.press("ArrowUp")
        page.locator("#close").click()
        start = position()
        page.keyboard.down("ArrowUp")
        page.wait_for_timeout(350)
        page.keyboard.up("ArrowUp")
        page.wait_for_timeout(120)
        assert position() > start + 0.4
        result = {
            "camera_journey": camera_result,
            "renderer": renderer,
            "viewport": "1280x720",
            "ship_median_fps": perf,
            "walking_distance": round(walk, 2),
            "running_distance": round(run, 2),
            "mast_collision": True,
            "camera_clearance": True,
        }
        (ROOT / ".runtime/qa/controller-results.json").write_text(
            json.dumps(result, indent=2)
        )
        print(result)
        browser.close()


if __name__ == "__main__":
    run()
