"""Play the three chapters through the visible UI with real Chromium and keyboard input."""

import json
import os
import re
import sys
from contextlib import nullcontext
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from qa_services import services, ROOT

OUT = ROOT / ".runtime" / "qa"
OUT.mkdir(parents=True, exist_ok=True)
# Only pressed keys drive travel. Read the same compass and position shown to players.
WALK = """async ([x,z])=>{
 const read=()=>{const n=document.querySelector('#position').textContent.match(/-?[0-9.]+/g);return n&&n.map(Number)};
 const held=new Set();const emit=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code.slice(-1),bubbles:true,cancelable:true}));
 const clear=()=>{for(const k of held)emit('keyup',k);held.clear()};
 const t=performance.now();let stop=0,last='',lastChange=t;
 try{while(performance.now()-t<35000){const p=read();if(!p){await new Promise(r=>setTimeout(r,75));continue}
 const dx=x-p[0],dz=z-p[1];const keys=new Set();
 if(Math.abs(dx)>.18)keys.add(dx>0?'KeyD':'KeyA');if(Math.abs(dz)>.18)keys.add(dz>0?'KeyW':'KeyS');
 if(!keys.size){return p}for(const k of [...held])if(!keys.has(k)){held.delete(k);emit('keyup',k)}
 for(const k of keys)if(!held.has(k)){held.add(k);emit('keydown',k)}
 const pos=p.join(',');if(pos!==last){last=pos;lastChange=performance.now()}else if(performance.now()-lastChange>3700)throw Error('Blocked at '+pos+' heading for '+[x,z]);
 await new Promise(r=>setTimeout(r,40))}
 throw Error('Walk timed out at '+read()+' heading for '+[x,z])}finally{clear()}
}"""


def main(live_demo=False):
    target=nullcontext((None,"http://localhost:5173")) if live_demo else services(True)
    with target as (_, url), sync_playwright() as pw:
        chrome = (
            Path(os.environ.get("PROGRAMFILES", "C:/Program Files"))
            / "Google/Chrome/Application/chrome.exe"
        )
        browser = pw.chromium.launch(
            **({"channel": "msedge"} if "--edge" in sys.argv else {"executable_path": str(chrome)}),
            headless=True,
            args=[
                "--enable-webgl",
                "--disable-background-timer-throttling",
                "--disable-renderer-backgrounding",
                "--autoplay-policy=no-user-gesture-required",
            ],
        )
        page = browser.new_page(
            viewport={"width": 1100, "height": 730}, device_scale_factor=1
        )
        page.set_default_timeout(45000)
        page.add_init_script(
            """window.__notes=[];const schedule=AudioParam.prototype.setValueAtTime;AudioParam.prototype.setValueAtTime=function(v,t){if(v>20)window.__notes.push({freq:Math.round(v),t});return schedule.call(this,v,t)};const connect=AudioNode.prototype.connect;AudioNode.prototype.connect=function(dest,...args){if(dest instanceof AudioDestinationNode){window.__meter=this.context.createAnalyser();connect.call(this,window.__meter)}return connect.call(this,dest,...args)}"""
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "console",
            lambda msg: print("console", msg.text[:220], flush=True)
            if msg.type == "error"
            else None,
        )

        def shot(name):
            page.wait_for_timeout(700)
            page.screenshot(
                path=str(OUT / (name + ".jpg")), type="jpeg", quality=82, timeout=30000
            )

        def walk(x, z):
            page.evaluate(WALK, [x, z])

        def interact(name):
            expect(page.locator("#interact")).to_contain_text(name, timeout=8000)
            page.keyboard.press("e")

        def obj(name):
            interact(name)
            expect(page.locator("#toast")).to_have_text(name + " · Stored in your inventory.")

        def chest(name, item):
            interact(name)
            page.get_by_role("button", name=item, exact=True).click()
            expect(page.get_by_role("dialog")).to_have_count(0)
            expect(page.locator("#toast")).to_have_text("Chest unlocked. Map fragment recovered.")

        def score_probe():
            page.evaluate("window.__notes=[]")
            page.wait_for_function("window.__notes.length >= 4", timeout=10000)
            rms = page.evaluate(
                "()=>{const d=new Float32Array(2048);window.__meter.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((a,b)=>a+b*b,0)/d.length)}"
            )
            assert rms > 0.00001, rms
            notes = page.evaluate("window.__notes")
            assert len(notes) >= 2, notes
            return sorted({n["freq"] for n in notes})

        def fps():
            return page.evaluate(
                """async()=>{const v=[];let last=performance.now();while(v.length<35){const t=await new Promise(requestAnimationFrame);v.push(t-last);last=t}return Math.round(1000/(v.slice(3).reduce((a,b)=>a+b)/32)*10)/10}"""
            )

        try:
            if live_demo:
                assert page.request.get(url+"/api/health").json().get("mode")=="local"
            page.goto(url)
            expect(page.locator("#connection")).to_have_text("Harbour online")
            page.evaluate("document.fonts.ready")
            shot("title")
            page.get_by_role("button", name="Settings", exact=True).click()
            page.get_by_text("Controls", exact=True).click()
            page.locator('[data-bind="interact"]').click()
            page.keyboard.press("i")
            expect(page.locator("#swap")).to_be_visible()
            page.locator("#swap").click()
            page.reload()
            page.locator("#settings").click()
            page.get_by_text("Controls", exact=True).click()
            expect(page.locator('[data-bind="interact"] kbd')).to_have_text("I")
            page.locator("#restore").click()
            page.get_by_text("General", exact=True).click()
            page.locator("#quality").select_option("Low")
            page.locator("#close").click()
            page.locator("#enter").click()
            page.locator("#demo").click()
            page.locator('[name="team"]').fill("Sea Trials" if live_demo else "Browser QA")
            page.locator("#join button").click()
            expect(page.locator("#preview")).to_be_visible()
            page.locator('[data-pirate="queen"]').click()
            page.mouse.move(200, 250)
            page.mouse.down()
            page.mouse.move(275, 250)
            page.mouse.up()
            shot("pirates")
            page.locator("#choose").click()
            page.locator("#replay").click()
            expect(page.locator("#story")).to_contain_text("sealed the treasure")
            expect(page.locator('.cinema[data-beat="1"]')).to_be_visible(timeout=10000)
            expect(page.locator('.cinema[data-beat="2"]')).to_be_visible(timeout=10000)
            expect(page.locator(".chart-piece")).to_have_count(5)
            page.wait_for_timeout(1700)
            assert len(set(page.locator(".chart-piece").evaluate_all(
                "(nodes) => nodes.map(n => getComputedStyle(n).transform)"
            ))) == 5
            shot("prologue-fragments")
            page.locator("#skip").click()
            expect(page.locator("#sail")).to_be_visible()
            page.locator("#sail").click()
            page.locator("#skip").click()
            expect(page.locator("#load")).to_have_count(0)
            expect(page.locator("#position")).to_contain_text("E ")
            page.wait_for_timeout(1000)
            shot("ship")
            perf = {"ship": fps()}
            sounds = {"ship": score_probe()}
            print("ship fps", perf, flush=True)
            # Mouse orbit and zoom use canvas listeners; restore north before navigating.
            canvas = page.locator("#world")
            for sector in ["E", "S", "W", "N"]:
                page.mouse.move(220, 312)
                page.mouse.down()
                page.mouse.move(744, 312, steps=10)
                page.mouse.up()
                expect(page.locator("#direction")).to_have_text(
                    re.compile(r"^" + sector + r"\s")
                )
                assert not page.evaluate("!!document.pointerLockElement")
                if sector == "S":
                    shot("crew-aft")
            canvas.click(position={"x": 280, "y": 285})
            page.wait_for_function("document.pointerLockElement === document.querySelector('#world')")
            heading_before = page.locator("#direction").inner_text()
            page.mouse.move(385, 305)
            page.wait_for_timeout(250)
            assert page.locator("#direction").inner_text() != heading_before
            page.evaluate("document.exitPointerLock?.()")
            page.mouse.wheel(0, 150)
            page.wait_for_timeout(220)
            assert float(canvas.get_attribute("data-zoom")) > 6.1
            # Reload resumes the persisted team and a fresh camera centred on north.
            page.reload()
            page.locator("#enter").click()
            page.locator("#sail").click()
            expect(page.locator("#position")).to_contain_text("E ")
            page.keyboard.down("Shift")
            page.keyboard.down("w")
            page.wait_for_timeout(420)
            page.keyboard.up("w")
            page.keyboard.up("Shift")
            page.keyboard.press("Space")
            page.wait_for_timeout(230)
            assert float(canvas.get_attribute("data-height")) > 0.25
            page.wait_for_timeout(850)
            assert float(canvas.get_attribute("data-height")) < 0.07
            walk(1.55, -1.7)
            obj("Sounding lead")
            page.keyboard.press("i")
            page.get_by_role("button", name="Sounding lead").click()
            expect(page.locator("#inspection")).to_contain_text("seabed")
            page.locator("#close").click()
            walk(-1.3, -3.5)
            obj("Corked message bottle")
            walk(-2.45, 2.30)
            interact("Earth chest")
            bottle = page.get_by_role("button", name="Corked message bottle", exact=True)
            for remaining in ["2 attempts left", "1 attempt left", "Chest locked"]:
                bottle.click()
                expect(page.locator("[data-attempts]")).to_contain_text(remaining)
            expect(bottle).to_be_disabled()
            page.locator("#close").click()
            page.keyboard.press("j")
            expect(page.locator(".parchment")).to_contain_text("Chest locked")
            page.locator("#close").click()
            page.reload()
            page.locator("#enter").click()
            page.locator("#sail").click()
            expect(page.locator("#position")).to_contain_text("E ")
            page.keyboard.press("j")
            expect(page.locator('[data-attempts="earth"]')).to_contain_text("Chest locked")
            page.locator("#close").click()
            walk(-1.6, 2.25)
            walk(-3.0, 4.3)
            walk(-2.2, 5.2)
            obj("Bent cabin key")
            walk(-2.8, 7.6)
            obj("Rain cup")
            walk(-2.2, 5.9)
            walk(0.6, 6.5)
            obj("Cracked spyglass")
            walk(-1.6, 6.6)
            walk(-2.0, 2.0)
            walk(0.4, 0.8)
            obj("Pirate lucky coin")
            walk(3.0, 0.1)
            obj("Stopped pocket watch")
            walk(2.55, 2.0)
            walk(1.15, -4.0)
            walk(0.65, -5.8)
            walk(0, -8.4)
            walk(-0.23, -10.70)
            obj("Burning glass")
            walk(0, -6.65)
            walk(0, -6.4)
            walk(-2.7, -6.4)
            walk(-4.85, -6.43)
            walk(-4.98, -5.67)
            obj("Bosun’s whistle")
            walk(-5.1, -4.1)
            walk(-3.3, -4)
            walk(-2.1, 1)
            walk(2.1, 3.16)
            walk(3.55, 3.16)
            walk(3.55, 6.05)
            page.set_viewport_size({"width": 892, "height": 835})
            shot("stairway-forward")
            for start, end, sector in [(740, 216, "W"), (216, 740, "N")]:
                page.mouse.move(start, 420)
                page.mouse.down()
                page.mouse.move(end, 420, steps=12)
                page.mouse.up()
                expect(page.locator("#direction")).to_have_text(re.compile(r"^" + sector + r"\s"))
                if sector == "W":
                    shot("stairway-left")
                    assert float(canvas.get_attribute("data-camera-distance")) > 3.0
            page.set_viewport_size({"width": 1100, "height": 730})
            walk(3.55, 8.7)
            walk(3.30, 10.85)
            walk(-0.80, 10.85)
            walk(-0.80, 9.30)
            obj("Star dial")
            page.keyboard.press("i")
            expect(page.locator("[data-item]")).to_have_count(10)
            page.locator("#close").click()
            assert float(canvas.get_attribute("data-height")) > 2.6
            page.keyboard.down("s")
            page.wait_for_timeout(850)
            page.keyboard.up("s")
            assert float(canvas.get_attribute("data-height")) > 2.6
            walk(-0.80, 10.85)
            walk(3.30, 10.85)
            walk(3.55, 8.72)
            walk(3.55, 3.62)
            assert float(canvas.get_attribute("data-height")) < 0.2
            walk(3.55, 3.22)
            walk(3.2, 2)
            chest("Water chest", "Rain cup")
            walk(-1.7, 3.22)
            walk(-1.7, 7.45)
            walk(-1.65, 9.76)
            chest("Sky chest", "Star dial")
            walk(-1.6, 7.05)
            walk(2.15, 3.16)
            walk(3.55, 3.16)
            walk(3.55, 8.72)
            walk(3.30, 10.85)
            walk(1.35, 10.85)
            chest("Air chest", "Bosun’s whistle")
            walk(3.30, 10.85)
            walk(3.55, 8.72)
            walk(3.55, 3.22)
            walk(1.15, -3.2)
            walk(0.8, -5.95)
            chest("Fire chest", "Burning glass")
            walk(-1.7, -5.95)
            walk(-1.7, 2.3)
            walk(-2.45, 2.3)
            interact("Earth chest")
            offer = page.get_by_role("button", name="Sounding lead", exact=True)
            expect(offer).to_be_enabled(timeout=125000)
            offer.click()
            page.locator("#cross").click()
            expect(page.locator("#objective")).to_contain_text("tracking")
            shot("island")
            perf["island"] = fps()
            sounds["island"] = score_probe()
            walk(-2.9, 1.35)
            interact("Tracking station")
            page.locator('[name="x"]').fill("26")
            page.locator('[name="y"]').fill("20")
            page.get_by_text("Submit answer", exact=True).click()
            expect(page.locator("#objective")).to_contain_text("cave entrance")
            walk(0, 2.5)
            walk(0, 11.4)
            interact("Cave entrance")
            expect(page.locator("#objective")).to_contain_text("cipher seals")
            shot("cave")
            perf["cave"] = fps()
            sounds["cave"] = score_probe()
            for n, (x, z, answer) in enumerate(
                [
                    (-4, -8, "6"),
                    (4.3, -3.82, "and"),
                    (-4.1, 2.4, "3"),
                    (4.25, 6.15, "7"),
                ],
                1,
            ):
                walk(0, z)
                walk(x, z)
                interact("Cipher seal")
                page.locator('[name="answer"]').fill(answer)
                page.get_by_text("Submit answer", exact=True).click()
                expect(page.locator("#answerform")).to_have_count(0)
                expect(page.locator("#progress")).to_contain_text(str(n) + " / 4")
                walk(0, z)
            walk(0, 10.3)
            interact("Final treasure vault")
            page.locator('[name="answer"]').fill("6387")
            page.get_by_text("Unlock vault", exact=True).click()
            expect(page.locator("#modal-title")).to_have_text("The treasure is yours")
            shot("victory")
            page.locator("#winboard").click()
            row = page.locator("#rankings tbody tr").filter(has_text="Sea Trials" if live_demo else "Browser QA")
            expect(row.locator("td").first).to_have_text(re.compile(r"[1-9]\d*"))
            expect(row.locator("td").last).to_have_text(re.compile(r"(\d+:)+\d{2}\.\d{6}"))
            assert not errors, errors
            assert len({tuple(v) for v in sounds.values()}) == 3, sounds
            summary = {
                "viewport": "1100x730",
                "quality": "Low",
                "fps": perf,
                "round_music_hz": sounds,
                "page_errors": errors,
                "complete": True,
            }
            summary["url"]=url
            filename="live-browser-results.json" if live_demo else "browser-results.json"
            (OUT / filename).write_text(json.dumps(summary, indent=2))
            print(summary)
        except BaseException:
            print("URL", page.url, "errors", errors, flush=True)
            print(page.locator("body").inner_text()[:1200], flush=True)
            shot("failure")
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main("--live-demo" in sys.argv)
