"""Exercise event management, entry gating, live standings and layout through Chromium."""

import csv
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from qa_services import services


def practice_from_lobby(browser, url):
    context = browser.new_context()
    player = context.new_page()
    player.goto(url)
    player.locator("#enter").click()
    player.locator("#demo").click()
    player.get_by_label("Team name").fill("Portal Trial")
    player.locator("#join button").click()
    player.locator("#choose").click()
    expect(player.locator("#sail")).to_be_disabled()
    with player.expect_popup() as popup:
        player.get_by_role("link", name="Open organiser portal").click()
    portal = popup.value
    expect(portal).to_have_url(url + "/organiser?room=TIDES")
    expect(portal.get_by_role("heading", name="Organiser portal")).to_be_visible()
    portal.locator("#login").get_by_label("Organiser name").fill("wrong")
    portal.get_by_label("Password", exact=True).fill("wrong")
    portal.get_by_role("button", name="Sign in", exact=True).click()
    expect(portal.get_by_role("alert")).to_contain_text("Invalid organiser credentials")
    portal.get_by_role("button", name="Sign in with test account").click()
    expect(portal.locator("#roomSelect")).to_have_value("TIDES")
    portal.reload()
    expect(portal.locator("#livecrews")).to_contain_text("Portal Trial")
    expect(player.locator("#raceclock")).to_have_text("Race 00:00:00")
    portal.get_by_role("button", name="Start competition").click()
    expect(portal.get_by_role("button", name="Pause", exact=True)).to_be_visible()
    portal.get_by_role("button", name="Sign out").click()
    expect(portal.locator("#testLogin")).to_be_visible()
    player.locator("#skip").click(timeout=20000)
    expect(player.locator("#position")).to_contain_text("E ")
    player.reload()
    player.locator("#enter").click()
    expect(player.locator(".lobbycard")).to_contain_text("Portal Trial")
    expect(player.locator("#sail")).to_be_enabled()
    context.close()


def run():
    with services(True, start_demo=False) as (_, url), sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        practice_from_lobby(browser, url)
        admin = browser.new_page(accept_downloads=True)
        crew = browser.new_page()
        admin.goto(url)
        admin.locator("#adminNav").click()
        admin.locator("#user").fill("harbourmaster")
        admin.locator("#pass").fill("BrassCompass!")
        admin.get_by_role("button", name="Sign in", exact=True).click()
        admin.get_by_role("button", name="New room", exact=True).click()
        admin.locator("#newroom").fill("REGATTA")
        admin.locator("#newpass").fill("brass-wheel")
        admin.get_by_role("button", name="Create room").click()
        expect(admin.locator("#roomSelect")).to_have_value("REGATTA")
        admin.get_by_role("button", name="Review room rules").click()
        expect(admin.locator("#publish")).to_be_enabled()
        admin.locator('[data-tab="Content"]').click()
        admin.locator("summary").filter(has_text="earth chest").click()
        admin.locator('[data-id="earth"][data-field="prompt"]').fill(
            "Which lead measures the water beneath this deck?"
        )
        admin.locator("#preview").click()
        expect(admin.locator("#proof")).to_contain_text("Which lead measures")
        admin.locator("#save").click()
        expect(admin.locator("#toast")).to_contain_text("Draft saved")
        admin.locator('[data-tab="Competition"]').click()
        admin.get_by_text("Optional points for event records").click()
        admin.locator("#rule-chest").fill("140")
        admin.locator("#rule-limit_minutes").fill("60")
        admin.locator("#publish").click()
        expect(admin.locator("#toast")).to_contain_text("Content published")
        admin.locator('[data-tab="Event"]').click()
        admin.locator("#announcement").fill("The wind is fair.")
        admin.locator("#ann button").click()
        crew.goto(url)
        crew.locator("#enter").click()
        crew.locator('[name="room"]').fill("REGATTA")
        crew.locator('[name="password"]').fill("wrong")
        crew.locator('[name="team"]').fill("Islanders")
        college = "Mariners College, Chennai"
        crew.get_by_label("College name (optional)").fill(college)
        crew.locator("#join button").click()
        expect(crew.locator("#joinerror")).to_contain_text("incorrect")
        crew.locator('[name="password"]').fill("brass-wheel")
        crew.locator("#join button").click()
        crew.locator("#choose").click()
        expect(crew.locator("#sail")).to_be_disabled()
        expect(crew.locator("#raceclock")).to_have_text("Race 00:00:00")
        crew.wait_for_timeout(1300)
        expect(crew.locator("#raceclock")).to_have_text("Race 00:00:00")
        expect(crew.locator("#lobbystate")).to_contain_text("The wind is fair.")
        crew_row = admin.locator("#livecrews tr").filter(has_text="Islanders")
        expect(crew_row.get_by_role("cell", name=college, exact=True)).to_be_visible(timeout=12000)
        admin.get_by_role("button", name="Close entry").click()
        admin.get_by_role("button", name="Start competition", exact=True).click()
        crew.locator("#skip").click(timeout=17000)
        expect(crew.locator("#position")).to_contain_text("E ")
        crew.wait_for_function("document.querySelector('#raceclock').textContent !== 'Race 00:00:00'")
        crew.evaluate("Date.now = () => 9999999999999")
        admin.get_by_role("button", name="Pause", exact=True).click()
        expect(crew.locator("#modal-title")).to_have_text(
            "Expedition paused", timeout=12000
        )
        paused_time = crew.locator("#raceclock").inner_text()
        crew.wait_for_timeout(1500)
        expect(crew.locator("#raceclock")).to_have_text(paused_time)
        crew.reload()
        crew.locator("#enter").click()
        expect(crew.locator("#raceclock")).to_have_text(paused_time)
        admin.get_by_role("button", name="Resume", exact=True).click()
        expect(crew.locator("#sail")).to_be_enabled(timeout=12000)
        crew.locator("#sail").click()
        expect(crew.locator("#position")).to_contain_text("E ")
        crew.wait_for_function("old => document.querySelector('#raceclock').textContent !== old", arg=paused_time)
        with admin.expect_download() as info:
            admin.get_by_role("button", name="Export CSV").click()
        with Path(info.value.path()).open(encoding="utf-8", newline="") as exported:
            row = next(row for row in csv.DictReader(exported) if row["name"] == "Islanders")
            assert row["college"] == college
        admin.locator('[data-tab="Competition"]').click()
        expect(admin.locator("#publish")).to_be_disabled()
        projector = browser.new_page()
        projector.goto(url + "?board=REGATTA")
        expect(projector.locator("#rankings")).to_contain_text("Islanders")
        mobile = browser.new_page(viewport={"width": 390, "height": 844})
        mobile.goto(url + "/organiser?room=TIDES")
        expect(mobile.locator("#testLogin")).to_be_visible()
        assert mobile.evaluate("document.documentElement.scrollWidth<=innerWidth")
        mobile.route("**/api/health", lambda route: route.fulfill(
            json={"mode": "local", "practice_login": False, "demo": None}
        ))
        mobile.reload()
        expect(mobile.locator("#login")).to_be_visible()
        expect(mobile.locator("#testLogin")).to_have_count(0)
        expect(mobile.get_by_text("BrassCompass!")).to_have_count(0)
        mobile.unroute("**/api/health")
        mobile.goto(url)
        assert mobile.evaluate("document.documentElement.scrollWidth<=innerWidth")
        mobile.locator("#enter").click()
        expect(mobile.get_by_role("dialog")).to_be_visible()
        expect(mobile.get_by_label("College name (optional)")).to_be_editable()
        print(
            "Edge verified the lobby-to-portal link, local and manual sign-in, invalid credentials, "
            "room selection, account persistence, independent sign-out and a waiting crew entering play. "
            "Official room publishing, start, pause/resume, CSV, projector and 390px layout passed."
        )
        browser.close()


if __name__ == "__main__":
    run()
