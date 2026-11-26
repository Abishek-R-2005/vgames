import os
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend.app.main import app, attempts
from backend.app.content import DEFAULT, OBJECTS
from backend.app.db import database, hash_password, initialize, practice_login_available


class CompetitionTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.env = patch.dict(
            os.environ,
            {
                "TREASURE_MODE": "local",
                "TREASURE_SQLITE": str(Path(self.folder.name) / "rules.db"),
            },
        )
        self.env.start()
        attempts.clear()
        self.c = TestClient(app)
        self.c.__enter__()
        self.a = {
            "Authorization": "Bearer "
            + self.c.post(
                "/api/admin/login",
                json={"username": "harbourmaster", "password": "BrassCompass!"},
            ).json()["token"]
        }
        self.assertEqual("waiting", self.c.get("/api/board/TIDES").json()["status"])
        self.assertEqual(200, self.cmd("start", "TIDES").status_code)

    def tearDown(self):
        self.c.__exit__(None, None, None)
        self.env.stop()
        self.folder.cleanup()

    def join(self, name="Sextant", room="TIDES", password="lantern"):
        r = self.c.post(
            "/api/join", json={"team": name, "room": room, "password": password}
        )
        self.assertEqual(200, r.status_code, r.text)
        return {"Authorization": "Bearer " + r.json()["token"]}

    def action(self, kind, target="", answer="", code=200):
        r = self.c.post(
            "/api/action",
            headers=self.h,
            json=dict(kind=kind, target=target, answer=answer),
        )
        self.assertEqual(code, r.status_code, r.text)
        return r.json()

    def cmd(self, kind, room="EVENT", value=""):
        return self.c.post(
            "/api/admin/rooms/" + room + "/command",
            headers=self.a,
            json={"command": kind, "value": value},
        )

    def test_practice_login_capability(self):
        self.assertIs(self.c.get("/api/health").json()["practice_login"], True)
        for override in ({"TREASURE_MODE": "postgres"}, {"TREASURE_ADMIN_USER": "custom"},
                         {"TREASURE_ADMIN_PASSWORD": "a different test password"}):
            with self.subTest(override=list(override)), patch.dict(os.environ, override):
                self.assertFalse(practice_login_available())
        with database(True) as db:
            db.run("UPDATE organisers SET password_hash=? WHERE id=?",
                   hash_password("replaced practice password"), "harbourmaster")
        self.assertFalse(practice_login_available())

    def test_portal_sign_out_preserves_crew(self):
        crew = self.join()
        room = "/api/admin/rooms/TIDES"
        self.assertEqual(401, self.c.get(room, headers=crew).status_code)
        self.assertTrue(self.c.get(room, headers=self.a).json()["rules_published"])
        self.c.post("/api/admin/logout", headers=self.a).raise_for_status()
        self.assertEqual(401, self.c.get(room, headers=self.a).status_code)
        self.assertEqual(200, self.c.get("/api/state", headers=crew).status_code)

    def test_full_voyage_and_replay(self):
        self.h = self.join()
        self.action("collect", "stone", code=409)
        self.c.post("/api/character", headers=self.h, json={"pirate": "shadow"})
        self.action("vault", answer="0000", code=409)
        self.action("enter", code=409)
        self.assertEqual({}, self.c.get("/api/state", headers=self.h).json()["riddles"])
        for element, r in reversed(list(DEFAULT.riddles.items())):
            self.action("collect", r.answer)
            self.action("collect", r.answer)
            if element == "earth":
                for decoy in ("bottle", "watch", "key", "spyglass", "coin"):
                    self.action("collect", decoy)
            self.action("discover", element)
            if element == "sky":
                self.action("collect", "cup")
                self.assertIn(
                    "Incorrect", self.action("unlock", element, "cup")["message"]
                )
                self.action("hint", element)
                self.action("hint", element)
            result = self.action("unlock", element, r.answer)
            if result["state"]["round"] == 1:
                self.action("unlock", element, r.answer)
        self.assertEqual(2, result["state"]["round"])
        self.assertCountEqual(
            ["bottle", "watch", "key", "spyglass", "coin"],
            result["state"]["inventory"],
        )
        self.assertEqual(490, result["state"]["points"])
        self.action("enter", code=409)
        self.assertFalse(self.action("tracking", answer="1,1")["state"]["located"])
        self.action("tracking", answer=DEFAULT.tracking.answer)
        self.action("enter")
        self.action("vault", answer="6387", code=409)
        for key, p in DEFAULT.challenges.items():
            self.action("solve", key, p.answer)
            self.action("solve", key, p.answer)
        self.assertIn("Incorrect", self.action("vault", answer="1111")["message"])
        code = "".join(p.digit for p in DEFAULT.challenges.values())
        finish = self.action("vault", answer=code)["state"]
        self.assertEqual(
            finish["completed"], self.action("vault", answer=code)["state"]["completed"]
        )
        self.assertEqual(1240, finish["points"])
        self.assertEqual(1, self.c.get("/api/board/TIDES").json()["teams"][0]["rank"])

    def test_room_lifecycle_and_content(self):
        self.c.post(
            "/api/admin/rooms",
            headers=self.a,
            json={"room": "EVENT", "password": "tidepool"},
        )
        self.h = self.join(room="EVENT", password="tidepool")
        self.c.post("/api/character", headers=self.h, json={"pirate": "queen"})
        self.action("collect", "stone", code=409)
        draft = DEFAULT.model_dump()
        draft["riddles"]["earth"]["prompt"] = "Which weight touches the sea bed?"
        draft["rules"]["chest"] = 42
        path = "/api/admin/rooms/EVENT"
        self.assertEqual(
            200, self.c.put(path + "/draft", headers=self.a, json=draft).status_code
        )
        self.assertEqual(200, self.cmd("publish").status_code)
        self.cmd("start")
        self.cmd("close")
        self.cmd("announce", value="Fair tide")
        self.assertEqual(
            409,
            self.c.post(
                "/api/join", json=dict(team="Other", room="EVENT", password="tidepool")
            ).status_code,
        )
        self.cmd("pause")
        self.action("collect", "stone", code=409)
        self.cmd("resume")
        self.action("collect", "stone")
        self.action("discover", "earth")
        self.assertEqual(42, self.action("unlock", "earth", "stone")["state"]["points"])
        draft["rules"]["chest"] = 99
        self.c.put(path + "/draft", headers=self.a, json=draft)
        self.assertEqual(409, self.cmd("publish").status_code)
        self.assertIn("Sextant", self.c.get(path + "/export", headers=self.a).text)
        self.assertEqual(
            "Fair tide", self.c.get("/api/state", headers=self.h).json()["announcement"]
        )
        self.assertEqual(401, self.c.get(path + "/export", headers=self.h).status_code)

    def test_session_boundary_and_validation(self):
        self.assertEqual(
            403,
            self.c.post(
                "/api/join", json=dict(team="Crew", room="TIDES", password="wrong")
            ).status_code,
        )
        self.h = self.join()
        self.assertEqual(
            409,
            self.c.post(
                "/api/join", json=dict(team="sextant", room="TIDES", password="lantern")
            ).status_code,
        )
        self.assertEqual(401, self.c.get("/api/state").status_code)
        self.assertEqual(
            401, self.c.get("/api/admin/rooms", headers=self.h).status_code
        )
        self.assertEqual(
            422,
            self.c.post(
                "/api/action", headers=self.h, json={"kind": "collect", "points": 9999}
            ).status_code,
        )
        self.c.post("/api/character", headers=self.h, json={"pirate": "captain"})
        self.assertEqual(
            409,
            self.c.post(
                "/api/character", headers=self.h, json={"pirate": "queen"}
            ).status_code,
        )
        self.action("collect", "stone")
        other = self.join("Independent crew")
        self.assertEqual(
            [], self.c.get("/api/state", headers=other).json()["collected"]
        )
        self.assertEqual(
            ["stone"], self.c.get("/api/state", headers=self.h).json()["inventory"]
        )

    def test_crew_registration_college(self):
        entry = dict(team="Returning crew", room="TIDES", password="lantern")
        roster = "/api/admin/rooms/TIDES"
        self.assertEqual(422, self.c.post("/api/join", json={**entry, "college": "x" * 101}).status_code)
        joined = self.c.post("/api/join", json={**entry, "college": "  Harbour College  "})
        joined.raise_for_status()
        self.assertEqual("Harbour College", self.c.get(roster, headers=self.a).json()["teams"][0]["college"])
        auth = {"Authorization": "Bearer " + joined.json()["token"]}
        update = "/api/crew/college"
        self.assertEqual(401, self.c.put(update, json={"college": "Other"}).status_code)
        self.c.put(update, headers=auth, json={"college": "Harbour Institute"}).raise_for_status()
        self.assertEqual("Harbour Institute", self.c.get(roster, headers=self.a).json()["teams"][0]["college"])

    def test_concurrent_unlock_is_once_only(self):
        self.h = self.join()
        self.c.post("/api/character", headers=self.h, json={"pirate": "hunter"})
        self.action("discover", "water")
        self.action("collect", "cup")
        with ThreadPoolExecutor(max_workers=8) as pool:
            list(pool.map(lambda _: self.action("unlock", "water", "cup"), range(12)))
        state = self.c.get("/api/state", headers=self.h).json()
        self.assertEqual((["water"], 100), (state["fragments"], state["points"]))

    def test_bonus_target_does_not_end_the_race(self):
        self.c.post(
            "/api/admin/rooms",
            headers=self.a,
            json={"room": "EVENT", "password": "tidepool"},
        )
        d = DEFAULT.model_dump()
        d["rules"]["limit_minutes"] = 1
        self.c.put("/api/admin/rooms/EVENT/draft", headers=self.a, json=d)
        self.cmd("publish")
        self.h = self.join(room="EVENT", password="tidepool")
        self.c.post("/api/character", headers=self.h, json={"pirate": "queen"})
        self.cmd("start")
        self.action("hint", "fire", code=409)
        with database(True) as db:
            db.run("UPDATE rooms SET started=? WHERE id='EVENT'", time.time() - 62)
        self.assertGreater(self.action("collect", "stone")["state"]["elapsed"], 60)

    def test_independent_persistent_attempts_and_paused_deadlines(self):
        self.h = self.join()
        self.c.post("/api/character", headers=self.h, json={"pirate": "queen"})
        for item in OBJECTS:
            snapshot = self.action("collect", item)["state"]
        self.assertEqual(10, len(set(snapshot["inventory"])))
        self.assertEqual(10, len({v["name"] for v in snapshot["items"].values()}))
        for chest in ("earth", "water", "fire"):
            self.action("discover", chest)
        start = time.time() + 1
        def snapshot():
            return self.c.get("/api/state", headers=self.h).json()
        with patch("time.time", return_value=start) as now:
            base = snapshot()["elapsed"]
            for chest in ("earth", "fire"):
                for item, remaining in zip(("key", "coin", "watch"), (2, 1, 0)):
                    result = self.action("unlock", chest, item)["state"]
                    self.assertEqual(remaining, result["chest_attempts"][chest]["remaining"])
            self.assertAlmostEqual(base + 120, result["chest_attempts"]["earth"]["unlock_at"])
            self.assertNotIn("earth", self.action("unlock", "earth", "stone")["state"]["fragments"])
            self.action("unlock", "water", "cup")
            now.return_value = start + 30
            self.cmd("pause", "TIDES")
            stopped = snapshot()
            initialize()  # Simulate a service restart on the existing database.
            now.return_value = start + 260
            self.assertEqual(stopped["elapsed"], snapshot()["elapsed"])
            self.assertEqual(stopped["chest_attempts"], snapshot()["chest_attempts"])
            self.action("unlock", "earth", "stone", code=409)
            self.cmd("resume", "TIDES")
            now.return_value += 89.9
            self.assertEqual(0, snapshot()["chest_attempts"]["earth"]["remaining"])
            now.return_value += .1
            self.assertEqual(3, snapshot()["chest_attempts"]["earth"]["remaining"])
            self.assertIn("earth", self.action("unlock", "earth", "stone")["state"]["fragments"])
            self.assertEqual(2, self.action("unlock", "fire", "bottle")["state"]["chest_attempts"]["fire"]["remaining"])
            self.assertEqual(1, self.action("unlock", "fire", "spyglass")["state"]["chest_attempts"]["fire"]["remaining"])
            now.return_value += 500
            self.assertEqual(1, snapshot()["chest_attempts"]["fire"]["remaining"])
            other = self.join("New crew")
            self.assertEqual(3, self.c.get("/api/state", headers=other).json()["chest_attempts"]["fire"]["remaining"])

    def test_common_start_and_subsecond_finish_order(self):
        self.c.post("/api/admin/rooms", headers=self.a, json={"room": "EVENT", "password": "tidepool"})
        self.cmd("publish")
        self.h = self.join("Swift", "EVENT", "tidepool")
        swift = self.h
        self.assertEqual(0, self.c.get("/api/state", headers=self.h).json()["elapsed"])
        start = int(time.time()) + 10
        with patch("time.time", return_value=start) as now:
            self.cmd("start")
            now.return_value += 15
            self.cmd("pause")
            now.return_value += 100
            self.cmd("resume")
            late = self.join("Late", "EVENT", "tidepool")
            unfinished = self.join("Waiting", "EVENT", "tidepool")
            for crew, finish_at in ((swift, .125), (late, .375)):
                self.h = crew
                s = self.c.post("/api/character", headers=crew, json={"pirate": "captain"}).json()
                self.assertGreaterEqual(s["elapsed"], 15)
                for chest, r in DEFAULT.riddles.items():
                    self.action("collect", r.answer)
                    self.action("discover", chest)
                    if crew == swift:
                        self.action("hint", chest)
                    self.action("unlock", chest, r.answer)
                self.assertGreaterEqual(self.action("tracking", answer=DEFAULT.tracking.answer)["state"]["elapsed"], 15)
                self.action("enter")
                for station, puzzle in DEFAULT.challenges.items():
                    self.action("solve", station, puzzle.answer)
                now.return_value = start + 120 + finish_at
                state = self.action("vault", answer="6387")["state"]
                self.assertEqual(20 + finish_at, state["completed"]["seconds"])
            now.return_value += 3600
            self.cmd("pause")
            rows = self.c.get("/api/board/EVENT").json()["teams"]
            self.assertEqual([(1, "Swift", 20.125), (2, "Late", 20.375), (None, "Waiting", None)],
                             [(r["rank"], r["name"], r["seconds"]) for r in rows])
            self.assertLess(rows[0]["points"], rows[1]["points"])
            self.assertEqual(20.125, self.c.get("/api/state", headers=swift).json()["elapsed"])
            self.assertGreater(self.c.get("/api/state", headers=unfinished).json()["elapsed"], 3600)

    def test_concurrent_misses_cannot_extend_a_cooldown(self):
        self.h = self.join()
        self.c.post("/api/character", headers=self.h, json={"pirate": "captain"})
        self.action("collect", "coin")
        self.action("discover", "earth")
        with ThreadPoolExecutor(max_workers=6) as pool:
            results = list(pool.map(lambda _: self.action("unlock", "earth", "coin"), range(10)))
        locks = {r["state"]["chest_attempts"]["earth"]["unlock_at"] for r in results} - {None}
        self.assertEqual(1, len(locks))
        self.assertEqual(3, self.c.get("/api/board/TIDES").json()["teams"][0]["mistakes"])

    def test_auto_started_demo_migration(self):
        self.h = self.join()
        start = int(time.time()) - 29 * 3600
        with database(True) as db:
            db.run("UPDATE rooms SET started=? WHERE id='TIDES'", start)
            db.run("DELETE FROM scoring_approvals WHERE room='TIDES'")
        self.c.post("/api/character", headers=self.h, json={"pirate": "captain"})
        self.action("collect", "coin")
        self.action("discover", "earth")
        now = start + 29 * 3600
        with patch("time.time", return_value=now) as wall:
            for _ in range(3):
                self.action("unlock", "earth", "coin")
            wall.return_value += 15
            initialize()
            migrated = self.c.get("/api/state", headers=self.h).json()
            self.assertEqual(("waiting", 0, ["coin"]), (migrated["status"], migrated["elapsed"], migrated["inventory"]))
            self.assertEqual(105, migrated["chest_attempts"]["earth"]["unlock_at"])
            self.assertEqual(0, self.c.get("/api/clock", headers=self.h).json()["elapsed"])
            self.cmd("start", "TIDES")
            wall.return_value += 3
            initialize()
            self.assertEqual(3, self.c.get("/api/clock", headers=self.h).json()["elapsed"])
