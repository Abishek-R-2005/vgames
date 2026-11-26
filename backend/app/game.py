import json
import time
from fastapi import HTTPException
from .content import CHESTS, OBJECTS

CHEST_TRIES = 3
COOLDOWN_SECONDS = 120


def require(condition, message, code=409):
    if not condition:
        raise HTTPException(code, message)


def values(db, table, field, team):
    return [
        r[field]
        for r in db.rows(
            f"SELECT {field} FROM {table} WHERE team=? ORDER BY {field}", team
        )
    ]


def elapsed(room, now):
    if room["started"] is None:
        return 0
    end = now if room["paused_at"] is None else room["paused_at"]
    return max(0, end - room["started"] - room["paused_total"])


def document(db, room):
    return json.loads(
        db.one("SELECT document FROM content_versions WHERE id=?", room["version"])[
            "document"
        ]
    )


def team_clock(db, team, room):
    completed = db.one(
        """SELECT c.finished,f.elapsed_us FROM completions c
           JOIN finish_times f ON f.team=c.team WHERE c.team=?""", team
    )
    if completed:
        completed["seconds"] = completed.pop("elapsed_us") / 1_000_000
        official = room["started"] is not None and completed["finished"] >= room["started"]
        return completed, completed["seconds"] if official else 0
    return None, elapsed(room, time.time())


def state(db, t, room):
    team = t["id"]
    content = document(db, room)
    progress = db.one("SELECT * FROM round_progress WHERE team=?", team)
    discovered = values(db, "discoveries", "chest", team)
    backpack = db.rows("SELECT object, consumed FROM inventory WHERE team=?", team)
    completed, clock = team_clock(db, team, room)
    attempts = {chest: {"remaining": CHEST_TRIES, "unlock_at": None} for chest in CHESTS}
    for row in db.rows("SELECT chest,mistakes,unlock_at FROM chest_attempts WHERE team=?", team):
        deadline = row["unlock_at"]
        if deadline is None or deadline > clock:
            attempts[row["chest"]] = {"remaining": CHEST_TRIES - row["mistakes"], "unlock_at": deadline}
    return dict(
        team=t["name"],
        room=room["id"],
        pirate=t["pirate"],
        status=room["status"],
        started=room["started"],
        announcement=room["announcement"],
        crews=db.one("SELECT count(*) AS n FROM teams WHERE room=?", room["id"])["n"],
        round=progress["round_no"],
        located=bool(progress["located"]),
        inventory=[r["object"] for r in backpack if not r["consumed"]],
        collected=[r["object"] for r in backpack],
        items={k: {"name": v[0], "description": v[1]} for k, v in OBJECTS.items()},
        riddles={k: content["riddles"][k]["prompt"] for k in discovered},
        fragments=values(db, "map_fragments", "chest", team),
        tracking=content["tracking"]["prompt"] if progress["round_no"] == 2 else None,
        challenges={k: p["prompt"] for k, p in content["challenges"].items()}
        if progress["round_no"] == 3
        else {},
        digits={
            r["puzzle"]: r["digit"]
            for r in db.rows("SELECT puzzle,digit FROM solutions WHERE team=?", team)
        },
        points=db.one("SELECT points FROM scores WHERE team=?", team)["points"],
        completed=completed,
        elapsed=clock,
        chest_attempts=attempts,
        hint_cost=content["rules"]["hint"],
        hints_used=values(db, "hints", "target", team),
    )


def act(db, t, room, kind, target, answer):
    s = state(db, t, room)
    require(t["pirate"], "Select a pirate first.")
    require(
        room["status"] == "running",
        "The organiser has paused the room or has not started it.",
    )
    if s["completed"]:
        return "Your treasure is already recorded."
    c = document(db, room)
    rules = c["rules"]
    team = t["id"]

    def award(points):
        db.run("UPDATE scores SET points=points+? WHERE team=?", points, team)

    def wrong():
        db.run(
            "UPDATE scores SET points=points-?,mistakes=mistakes+1 WHERE team=?",
            rules["mistake"],
            team,
        )
        return "Incorrect answer. Try again."

    if kind == "hint":
        pool = (
            c["riddles"]
            if s["round"] == 1
            else {"tracking": c["tracking"]}
            if s["round"] == 2
            else c["challenges"]
        )
        require(
            target in pool and (s["round"] != 1 or target in s["riddles"]),
            "Discover this puzzle first.",
        )
        if db.run(
            "INSERT INTO hints VALUES(?,?) ON CONFLICT DO NOTHING", team, target
        ).rowcount:
            award(-rules["hint"])
        return pool[target]["hint"]
    if kind in ("collect", "discover", "unlock"):
        require(s["round"] == 1, "The ship chapter is closed.")
        if kind == "collect":
            require(target in OBJECTS, "Unknown object.", 422)
            db.run(
                "INSERT INTO inventory(team,object) VALUES(?,?) ON CONFLICT DO NOTHING",
                team,
                target,
            )
            return "Stored in your inventory."
        require(target in CHESTS, "Unknown chest.", 422)
        if kind == "discover":
            db.run(
                "INSERT INTO discoveries VALUES(?,?) ON CONFLICT DO NOTHING",
                team,
                target,
            )
            return "Riddle added to your journal."
        if target in s["fragments"]:
            return "You already have this fragment."
        attempt = s["chest_attempts"][target]
        if attempt["unlock_at"] is not None:
            return "This chest is cooling down. You can try another chest."
        require(
            target in s["riddles"] and answer in s["inventory"],
            "Inspect this chest and select an object you carry.",
        )
        if answer != c["riddles"][target]["answer"]:
            mistakes = CHEST_TRIES - attempt["remaining"] + 1
            deadline = s["elapsed"] + COOLDOWN_SECONDS if mistakes == CHEST_TRIES else None
            db.run(
                """INSERT INTO chest_attempts(team,chest,mistakes,unlock_at) VALUES(?,?,?,?)
                   ON CONFLICT(team,chest) DO UPDATE SET mistakes=excluded.mistakes,unlock_at=excluded.unlock_at""",
                team, target, mistakes, deadline,
            )
            wrong()
            return ("Incorrect offer. This chest is locked for two minutes." if deadline is not None
                    else "Incorrect offer. The object stays in your inventory.")
        db.run("DELETE FROM chest_attempts WHERE team=? AND chest=?", team, target)
        db.run(
            "UPDATE inventory SET consumed=1 WHERE team=? AND object=?", team, answer
        )
        db.run("INSERT INTO map_fragments VALUES(?,?)", team, target)
        award(rules["chest"])
        if len(s["fragments"]) == 4:
            db.run("UPDATE round_progress SET round_no=2 WHERE team=?", team)
        return "Chest unlocked. Map fragment recovered."
    if kind in ("tracking", "enter"):
        require(s["round"] == 2, "Find all five map fragments first.")
        if kind == "enter":
            require(s["located"], "Locate the cave with the tracking station first.")
            db.run("UPDATE round_progress SET round_no=3 WHERE team=?", team)
            return "You enter the cave."
        if s["located"]:
            return "The cave is marked on your map."
        if answer.replace(" ", "") != c["tracking"]["answer"]:
            return wrong()
        db.run("UPDATE round_progress SET located=1 WHERE team=?", team)
        award(rules["coordinates"])
        return "Signal acquired. Follow the beacon to the cave."
    require(s["round"] == 3, "Enter the cave first.")
    if kind == "solve":
        require(target in c["challenges"], "Unknown station.", 422)
        if target in s["digits"]:
            return "This seal is already broken."
        p = c["challenges"][target]
        if answer.strip().casefold() != p["answer"].casefold():
            return wrong()
        db.run("INSERT INTO solutions VALUES(?,?,?)", team, target, p["digit"])
        award(rules["challenge"])
        return "Seal broken. Digit recorded in your journal."
    require(
        kind == "vault" and len(s["digits"]) == 4,
        "Solve the four programming stations first.",
    )
    if answer != "".join(s["digits"][str(i)] for i in range(1, 5)):
        return wrong()
    finished = time.time()
    duration_us = round(elapsed(room, finished) * 1_000_000)
    seconds = duration_us // 1_000_000
    bonus = max(0, rules["limit_minutes"] - seconds // 60) * rules["bonus_per_minute"]
    db.run("INSERT INTO completions VALUES(?,?,?)", team, finished, seconds)
    db.run("INSERT INTO finish_times VALUES(?,?)", team, duration_us)
    award(rules["vault"] + bonus)
    return "The lost treasure is yours."


def standings(db, room, private=False):
    # All crews share the same start and pauses, so finish order is elapsed-time order.
    # The finish stamp also preserves the order of historical whole-second results.
    rows = db.rows(
        """SELECT t.name,t.college,t.pirate,t.seen,s.points,s.mistakes,p.round_no,f.elapsed_us,c.finished
        FROM teams t JOIN scores s ON s.team=t.id JOIN round_progress p ON p.team=t.id LEFT JOIN completions c ON c.team=t.id
        LEFT JOIN finish_times f ON f.team=t.id WHERE t.room=?
        ORDER BY CASE WHEN c.finished >= ? THEN 0 WHEN c.finished IS NULL THEN 1 ELSE 2 END,c.finished,t.name_key""",
        room["id"], room["started"],
    )
    for i, row in enumerate(rows, 1):
        last = row.pop("seen")
        duration = row.pop("elapsed_us")
        row["seconds"] = duration / 1_000_000 if duration is not None else None
        row["rank"] = i if duration is not None and room["started"] is not None and row["finished"] >= room["started"] else None
        if private:
            row["connected"] = time.time() - last < 40
    return rows
