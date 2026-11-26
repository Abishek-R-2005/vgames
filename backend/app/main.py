import csv
import io
import json
import secrets
import time
from collections import deque
from contextlib import asynccontextmanager
from threading import Lock
from typing import Literal
from uuid import uuid4
from fastapi import FastAPI, Depends, Header, Request
from fastapi.responses import Response
from pydantic import Field
from .content import Strict, Content, DEFAULT
from .db import (
    database,
    initialize,
    practice_login_available,
    prod,
    digest,
    matches,
    publish,
    make_room,
    hash_password,
)
from .game import state, act, require, standings, team_clock


@asynccontextmanager
async def lifespan(app):
    initialize()
    app.state.practice_login = practice_login_available()
    yield


app = FastAPI(
    title="The Lost Treasure", lifespan=lifespan, docs_url=None if prod() else "/docs"
)
attempts = {}
guard = Lock()


def throttle(key, limit, interval=60):
    now = time.monotonic()
    with guard:
        if len(attempts) > 4096:
            for k in [k for k, q in attempts.items() if not q or now - q[-1] > 600]:
                del attempts[k]
        q = attempts.setdefault(key, deque())
        while q and q[0] < now - interval:
            q.popleft()
        require(len(q) < limit, "Too many requests. Try again shortly.", 429)
        q.append(now)


def bearer(authorization: str = Header(default="")):
    return (
        digest(authorization.removeprefix("Bearer "))
        if authorization.startswith("Bearer ")
        else ""
    )


def session(db, token, column):
    row = db.one(
        f"SELECT {column} AS id FROM sessions WHERE digest=? AND expires>? AND {column} IS NOT NULL",
        token,
        time.time(),
    )
    require(row, "Session expired. Sign in again.", 401)
    return row["id"]


def admin(token=Depends(bearer)):
    with database() as db:
        return session(db, token, "organiser")


def issue(db, column, identity):
    token = secrets.token_urlsafe(36)
    db.run(
        f"INSERT INTO sessions(digest,{column},expires) VALUES(?,?,?)",
        digest(token),
        identity,
        time.time() + (86400 * 7 if column == "team" else 28800),
    )
    return token


def get_room(db, code, lock=False):
    r = (db.locked if lock else db.one)("SELECT * FROM rooms WHERE id=?", code.upper())
    require(r, "Room not found.", 404)
    return r


def published_for_start(db, room):
    return bool(db.one("SELECT room FROM scoring_approvals WHERE room=? AND version=?",
                       room["id"], room["version"]))


def crew(db, token, write=False):
    key = session(db, token, "team")
    team = db.one("SELECT * FROM teams WHERE id=?", key)
    room = db.one(
        "SELECT * FROM rooms WHERE id=?" + (" FOR SHARE" if write and prod() else ""),
        team["room"],
    )
    if write and prod():
        team = db.locked("SELECT * FROM teams WHERE id=?", key)
    return team, room


class Join(Strict):
    room: str = Field(min_length=1, max_length=24)
    password: str = Field(min_length=1, max_length=128)
    team: str = Field(min_length=1, max_length=48)
    college: str = Field(default="", max_length=100)


class CrewAffiliation(Strict):
    college: str = Field(min_length=1, max_length=100)


class Login(Strict):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class OrganiserSignup(Strict):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$")
    password: str = Field(min_length=12, max_length=128)


class Choice(Strict):
    pirate: Literal["captain", "queen", "hunter", "navigator", "shadow"]


class Action(Strict):
    kind: Literal[
        "collect", "discover", "unlock", "tracking", "enter", "solve", "vault", "hint"
    ]
    target: str = Field(default="", max_length=32)
    answer: str = Field(default="", max_length=128)


class RoomCreate(Strict):
    room: str = Field(pattern=r"^[A-Za-z0-9_-]{2,24}$")
    password: str = Field(min_length=4, max_length=128)


class Command(Strict):
    command: Literal[
        "start",
        "pause",
        "resume",
        "open",
        "close",
        "announce",
        "password",
        "publish",
        "college",
    ]
    value: str = Field(default="", max_length=400)
    team: str = Field(default="", max_length=48)


@app.get("/api/health")
def health():
    return {
        "application": "the-lost-treasure",
        "ranking": "completion_time",
        "practice_login": app.state.practice_login,
        "mode": "postgres" if prod() else "local",
        "demo": None
        if prod()
        else {"room": "TIDES", "password": "lantern", "team": "The Wayfarers"},
    }


@app.post("/api/join")
def join(body: Join, request: Request):
    # The shared event network can seat many crews behind one address.
    throttle(("join", request.client.host), 400)
    with database() as db:
        r = get_room(db, body.room)
        require(
            matches(body.password, r["password_hash"]),
            "Room password is incorrect.",
            403,
        )
    with database(True) as db:
        room = get_room(db, body.room, True)
        require(
            room["entry_open"] and room["password_hash"] == r["password_hash"],
            "Room entry is closed or the password changed.",
        )
        require(
            not db.one(
                "SELECT id FROM teams WHERE room=? AND name_key=?",
                room["id"],
                body.team.casefold(),
            ),
            "That crew name is already aboard. Resume on the original browser or choose another name.",
        )
        team = uuid4().hex
        now = time.time()
        db.run(
            "INSERT INTO teams(id,room,name,name_key,college,seen,joined) VALUES(?,?,?,?,?,?,?)",
            team,
            room["id"],
            body.team,
            body.team.casefold(),
            body.college,
            now,
            now,
        )
        db.run("INSERT INTO round_progress(team,round_no) VALUES(?,1)", team)
        db.run("INSERT INTO scores(team) VALUES(?)", team)
        pause = room["paused_total"] + (
            now - room["paused_at"] if room["paused_at"] else 0
        )
        db.run("INSERT INTO entry_clocks VALUES(?,?)", team, pause)
        return {"token": issue(db, "team", team)}


@app.put("/api/crew/college")
def update_crew_college(body: CrewAffiliation, token=Depends(bearer)):
    with database(True) as db:
        team = session(db, token, "team")
        db.run("UPDATE teams SET college=? WHERE id=?", body.college, team)
    return {"message": "College name saved."}


@app.get("/api/state")
def read_state(token=Depends(bearer)):
    with database() as db:
        t, r = crew(db, token)
        result = state(db, t, r)
    if time.time() - t["seen"] > 12:
        with database(True) as db:
            db.run("UPDATE teams SET seen=? WHERE id=?", time.time(), t["id"])
    return result


@app.get("/api/clock")
def read_clock(token=Depends(bearer)):
    with database() as db:
        t, room = crew(db, token)
        _, seconds = team_clock(db, t["id"], room)
        return {"elapsed": seconds}


@app.post("/api/character")
def character(body: Choice, token=Depends(bearer)):
    with database(True) as db:
        t, r = crew(db, token, True)
        require(
            not t["pirate"] or t["pirate"] == body.pirate,
            "This crew has already chosen a pirate.",
        )
        db.run("UPDATE teams SET pirate=? WHERE id=?", body.pirate, t["id"])
        t["pirate"] = body.pirate
        return state(db, t, r)


@app.post("/api/action")
def action(body: Action, token=Depends(bearer)):
    throttle(("action", token), 120)
    with database(True) as db:
        t, r = crew(db, token, True)
        message = act(db, t, r, body.kind, body.target, body.answer)
        return {"message": message, "state": state(db, t, r)}


@app.get("/api/board/{room}")
def board(room: str):
    with database() as db:
        r = get_room(db, room)
        return {"room": r["id"], "status": r["status"], "teams": standings(db, r)}


@app.post("/api/admin/login")
def login(body: Login, request: Request):
    throttle(("admin", request.client.host), 12, 300)
    with database() as db:
        row = db.one("SELECT * FROM organisers WHERE id=?", body.username)
    require(
        row and matches(body.password, row["password_hash"]),
        "Invalid organiser credentials.",
        401,
    )
    with database(True) as db:
        return {"token": issue(db, "organiser", row["id"])}


@app.post("/api/admin/signup")
def signup(body: OrganiserSignup, request: Request):
    require(
        not prod()
        and request.client is not None
        and request.client.host in {"127.0.0.1", "::1", "localhost"},
        "Organiser self-sign-up is available from this computer in local mode only.",
        403,
    )
    throttle(("admin-signup", request.client.host), 5, 300)
    username = body.username.strip().lower()
    with database(True) as db:
        require(
            not db.one("SELECT id FROM organisers WHERE LOWER(id)=?", username),
            "That organiser name is already in use.",
            409,
        )
        result = db.run(
            "INSERT INTO organisers(id,password_hash) VALUES(?,?) ON CONFLICT DO NOTHING",
            username,
            hash_password(body.password),
        )
        require(result.rowcount == 1, "That organiser name is already in use.", 409)
        token = issue(db, "organiser", username)
    return {"token": token}


@app.post("/api/admin/logout")
def logout(token=Depends(bearer)):
    with database(True) as db:
        db.run("DELETE FROM sessions WHERE digest=? AND organiser IS NOT NULL", token)
    return {"message": "Signed out."}


@app.get("/api/admin/rooms")
def rooms(_=Depends(admin)):
    with database() as db:
        return db.rows("SELECT id,status,entry_open FROM rooms ORDER BY id")


@app.post("/api/admin/rooms")
def create(body: RoomCreate, _=Depends(admin)):
    with database(True) as db:
        require(
            not db.one("SELECT id FROM rooms WHERE id=?", body.room.upper()),
            "Room already exists.",
        )
        version = publish(db, DEFAULT)
        make_room(
            db, body.room.upper(), body.password, version, DEFAULT.model_dump_json()
        )
    return {"room": body.room.upper()}


@app.get("/api/admin/rooms/{code}")
def control(code: str, _=Depends(admin)):
    with database() as db:
        r = get_room(db, code)
        return {
            k: r[k]
            for k in [
                "id",
                "status",
                "entry_open",
                "announcement",
                "version",
                "started",
            ]
        } | {"draft": json.loads(r["draft"]), "teams": standings(db, r, True),
             "rules_published": published_for_start(db, r)}


@app.put("/api/admin/rooms/{code}/draft")
def draft(code: str, body: Content, _=Depends(admin)):
    with database(True) as db:
        get_room(db, code, True)
        db.run(
            "UPDATE rooms SET draft=? WHERE id=?", body.model_dump_json(), code.upper()
        )
    return {"message": "Draft saved."}


@app.post("/api/admin/rooms/{code}/command")
def command(code: str, body: Command, _=Depends(admin)):
    with database(True) as db:
        r = get_room(db, code, True)
        rid = r["id"]
        kind = body.command
        now = time.time()
        if kind == "start":
            require(r["status"] == "waiting", "Only waiting rooms can start.")
            require(
                published_for_start(db, r),
                "Publish the room rules before starting.",
            )
            db.run("UPDATE rooms SET status='running',started=? WHERE id=?", now, rid)
        elif kind == "pause":
            require(r["status"] == "running", "Room is not running.")
            db.run("UPDATE rooms SET status='paused',paused_at=? WHERE id=?", now, rid)
        elif kind == "resume":
            require(r["status"] == "paused", "Room is not paused.")
            db.run(
                "UPDATE rooms SET status='running',paused_total=paused_total+?,paused_at=NULL WHERE id=?",
                now - r["paused_at"],
                rid,
            )
        elif kind in ("open", "close"):
            db.run("UPDATE rooms SET entry_open=? WHERE id=?", int(kind == "open"), rid)
        elif kind == "announce":
            db.run("UPDATE rooms SET announcement=? WHERE id=?", body.value, rid)
        elif kind == "password":
            require(
                4 <= len(body.value) <= 128, "Use a password of 4–128 characters.", 422
            )
            db.run(
                "UPDATE rooms SET password_hash=? WHERE id=?",
                hash_password(body.value),
                rid,
            )
        elif kind == "college":
            require(
                db.run(
                    "UPDATE teams SET college=? WHERE room=? AND name=?",
                    body.value[:100],
                    rid,
                    body.team,
                ).rowcount,
                "Unknown team.",
                404,
            )
        elif kind == "publish":
            require(
                r["status"] == "waiting", "Started rooms use a frozen content version."
            )
            v = publish(db, Content.model_validate_json(r["draft"]))
            db.run("UPDATE rooms SET version=? WHERE id=?", v, rid)
            db.run(
                "INSERT INTO scoring_approvals VALUES(?,?) ON CONFLICT(room) DO UPDATE SET version=excluded.version",
                rid,
                v,
            )
    return {"message": "Room updated."}


@app.get("/api/admin/rooms/{code}/export")
def export(code: str, _=Depends(admin)):
    with database() as db:
        rows = standings(db, get_room(db, code))
    out = io.StringIO()
    keys = [
        "rank",
        "name",
        "college",
        "pirate",
        "round_no",
        "points",
        "mistakes",
        "seconds",
        "finished",
    ]
    writer = csv.DictWriter(out, keys)
    writer.writeheader()
    for row in rows:
        writer.writerow(
            {
                k: (
                    "'" + v
                    if isinstance(v, str)
                    and v.lstrip().startswith(("=", "+", "-", "@"))
                    else v
                )
                for k, v in row.items()
            }
        )
    return Response(out.getvalue(), media_type="text/csv")
