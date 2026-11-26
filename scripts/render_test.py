"""Check actual Round 1 pixels in Edge, including the first view after reconnect."""

import argparse
import os
import time
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright, expect
from qa_services import ROOT, services


def foreground_pixels(capture):
    image = Image.open(BytesIO(capture)).convert("RGB")
    w, h = image.size
    patch = image.crop((w // 5, h * 3 // 5, w * 4 // 5, h * 9 // 10)).resize((120, 50))
    coat = image.crop(
        (int(w * 0.48), int(h * 0.52), int(w * 0.52), int(h * 0.62))
    ).resize((20, 30))

    def fraction(region, matches):
        data = region.tobytes()
        return round(
            sum(matches(*data[i : i + 3]) for i in range(0, len(data), 3))
            / (region.width * region.height),
            3,
        )

    return {
        "deck": fraction(patch, lambda r, g, b: r > b * 1.18 and r > g * 1.04),
        "captain": fraction(
            coat, lambda r, g, b: r > g * 2.2 and r > b * 1.7 and r > 30
        ),
    }


def check_foreground(capture):
    fractions = foreground_pixels(capture)
    assert fractions["deck"] > 0.25 and fractions["captain"] > 0.30, fractions
    return fractions


def inspect_crew(page, dest):
    # Use the development module's existing scene and a temporary inspection
    # camera. Gameplay navigation is exercised separately by browser_test.py.
    page.evaluate("""async () => {
      const {Engine, FreeCamera, Vector3} = await import('/src/game/babylon.ts');
      const scene = Engine.LastCreatedScene, original = scene.activeCamera;
      const observer = new FreeCamera('crew inspection', Vector3.Zero(), scene);
      window.crewInspection = {
        look(name, dx, dy, dz) {
          const p = scene.getTransformNodeByName(name).getAbsolutePosition();
          observer.position.set(p.x + dx, p.y + dy, p.z + dz);
          observer.setTarget(new Vector3(p.x, p.y + 1.1, p.z));
          scene.activeCamera = observer;
        },
        sample() {
          const node = n => scene.getTransformNodeByName(n);
          const reach = role => node(role).getDescendants().find(n => n.name === 'wrist').getAbsolutePosition().z;
          return [node('sailing hull').rotation.z, node('sail on yard').scaling.z,
              node('helm').rotation.z, reach('Helmsman'), reach('Chart navigator'),
              node('Chart navigator').getDescendants().filter(n => n.name === 'shoulder')[1].rotation.x];
        },
        pose() {
          const player = scene.getTransformNodeByName('pirate');
          const joints = player.getDescendants();
          return ['knee','elbow','wrist'].map(name => {
            const joint = joints.find(n => n.name === name);
            return name === 'wrist' ? joint.rotation.z : joint.rotation.x;
          });
        },
        finish() {scene.activeCamera = original; observer.dispose(); delete window.crewInspection;}
      };
    }""")
    try:
        before = page.evaluate("crewInspection.sample()")
        for role, offset, name in [
            ("Helmsman", [1.9, 1.85, 1.45], "helmsman"),
            ("Chart navigator", [1.9, 1.95, -1.2], "navigator"),
        ]:
            page.evaluate("args => crewInspection.look(...args)", [role, *offset])
            page.wait_for_timeout(490)
            page.locator("#world").screenshot(path=dest / ("crew-" + name + ".png"))
        after = page.evaluate("crewInspection.sample()")
        assert all(abs(a - b) > 0.00001 for a, b in zip(before, after)), (before, after)
        print("Animated hull, sail, helm and working crew confirmed.", flush=True)
        page.evaluate("crewInspection.look('pirate', 2.9, 1.5, 3.2)")
        for moving in ["walk", "run"]:
            if moving == "run":
                page.keyboard.down("Shift")
            page.keyboard.down("w")
            try:
                samples = []
                for _ in range(5):
                    page.wait_for_timeout(80)
                    samples.append(page.evaluate("crewInspection.pose()"))
                assert all(max(axis) - min(axis) > 0.025 for axis in zip(*samples)), samples
            finally:
                page.keyboard.up("w")
                page.keyboard.up("Shift")
        print("Player knees, elbows and wrists articulated during walk and run.", flush=True)
    finally:
        page.evaluate("crewInspection.finish()")


def cold_resume(browser, original, url, route_api, dest):
    context = browser.new_context(
        storage_state=original.context.storage_state(),
        viewport={"width": 1920, "height": 925},
    )
    original.unroute_all(behavior="wait")
    original.close()
    page = context.new_page()
    if route_api:
        page.route("**/api/**", route_api)
    pending = []
    page.route("**/default.fragment-*.js*", lambda route: pending.append(route))
    page.goto(url)
    page.locator("#enter").click()
    page.locator("#sail").click()
    deadline = time.monotonic() + 12
    while not pending and time.monotonic() < deadline:
        page.wait_for_timeout(50)
    assert pending, "The cold shader download was not intercepted."
    page.wait_for_timeout(450)
    covered = page.locator("#load").is_visible()
    capture = page.screenshot()
    (dest / "edge-cold-start.png").write_bytes(capture)
    print("Waiting for foreground shader: loading cover", covered, flush=True)
    for route in pending:
        route.continue_()
    expect(page.locator("#position")).to_contain_text("E ", timeout=45000)
    expect(page.locator("#load")).to_have_count(0, timeout=45000)
    page.wait_for_timeout(300)
    check_foreground(page.locator("#world").screenshot())
    page.unroute_all(behavior="wait")
    context.close()
    assert covered, "Exposed the ocean before the character and deck shader was ready."


def run(dev=False, software=False):
    dest = ROOT / ".runtime/qa"
    dest.mkdir(parents=True, exist_ok=True)
    with services(not dev) as (api, url), sync_playwright() as p:
        if dev:
            url = "http://localhost:5173"
        edge = (
            Path(os.environ["ProgramFiles(x86)"])
            / "Microsoft/Edge/Application/msedge.exe"
        )
        args = (
            ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
            if software
            else []
        )
        browser = p.chromium.launch(executable_path=str(edge), headless=True, args=args)
        page = browser.new_page(viewport={"width": 1920, "height": 925})
        page.set_default_timeout(45000)
        errors = []
        page.on(
            "console",
            lambda m: errors.append(m.text[:360]) if m.type == "error" else None,
        )
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "requestfailed",
            lambda r: print(
                "Request failed", r.url.split("?")[0], r.failure, flush=True
            ),
        )
        route_api = None
        if dev:
            # Exercise the actual Vite modules using a disposable crew database.
            def route_api(route):
                path = urlsplit(route.request.url).path
                route.fulfill(response=route.fetch(url=api + path))

            page.route("**/api/**", route_api)
        page.goto(url)
        page.locator("#enter").click()
        page.locator("#demo").click()
        page.locator("#join button").click()
        page.locator("#choose").click()
        page.locator("#sail").click()
        page.locator("#skip").click()
        expect(page.locator("#position")).to_contain_text("E ", timeout=45000)

        def snapshot(name):
            data = page.locator("#world").screenshot(timeout=45000)
            (dest / ("edge-" + name + ".png")).write_bytes(data)
            print(name, check_foreground(data), flush=True)

        snapshot("first-frame")
        page.wait_for_timeout(1800)
        snapshot("default")
        for preset in ["Low", "High", "Medium"]:
            page.locator("#settings").click()
            page.locator("#quality").select_option(preset)
            page.locator("#close").click()
            page.wait_for_timeout(550)
            snapshot(preset)
        page.set_viewport_size({"width": 1280, "height": 720})
        page.wait_for_timeout(500)
        snapshot("resize")
        page.set_viewport_size({"width": 1920, "height": 925})
        if dev:
            inspect_crew(page, dest)
        page.reload()
        page.locator("#enter").click()
        page.locator("#sail").click()
        expect(page.locator("#position")).to_contain_text("E ", timeout=45000)
        snapshot("reconnect")
        cold_resume(browser, page, url, route_api, dest)
        browser.close()
        print("Browser errors", errors[:15], flush=True)
        assert not errors, errors[:3]


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--dev", action="store_true")
    args.add_argument("--software", action="store_true")
    opt = args.parse_args()
    run(opt.dev, opt.software)
