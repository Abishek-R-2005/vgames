import hashlib
import os
import secrets
import sqlite3
from threading import BoundedSemaphore

_password_slots = BoundedSemaphore(4)
import time
from contextlib import closing, contextmanager
from pathlib import Path
from uuid import uuid4
from .content import DEFAULT, PIRATES, OBJECTS, CHESTS

ROOT = Path(__file__).resolve().parents[2]
PRACTICE_ORGANISER = "harbourmaster"
PRACTICE_PASSWORD = "BrassCompass!"


def prod():
    return os.getenv("TREASURE_MODE", "local") == "postgres"


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def hash_password(value, salt=None):
    salt = salt or secrets.token_hex(16)
    with _password_slots:
        return (
            salt
            + "."
            + hashlib.scrypt(
                value.encode(), salt=salt.encode(), n=16384, r=8, p=1
            ).hex()
        )


def matches(value, stored):
    return secrets.compare_digest(hash_password(value, stored.split(".")[0]), stored)


def practice_login_available():
    if prod() or os.getenv("TREASURE_ADMIN_USER", PRACTICE_ORGANISER) != PRACTICE_ORGANISER:
        return False
    if os.getenv("TREASURE_ADMIN_PASSWORD", PRACTICE_PASSWORD) != PRACTICE_PASSWORD:
        return False
    with database() as db:
        account = db.one("SELECT password_hash FROM organisers WHERE id=?", PRACTICE_ORGANISER)
    return bool(account and matches(PRACTICE_PASSWORD, account["password_hash"]))


class Store:
    def __init__(self, conn):
        self.conn = conn

    def run(self, sql, *params):
        return self.conn.execute(sql.replace("?", "%s") if prod() else sql, params)

    def one(self, sql, *params):
        r = self.run(sql, *params).fetchone()
        return dict(r) if r is not None else None

    def rows(self, sql, *params):
        return [dict(r) for r in self.run(sql, *params).fetchall()]

    def locked(self, sql, *params):
        return self.one(sql + (" FOR UPDATE" if prod() else ""), *params)


@contextmanager
def database(write=False):
    if prod():
        import psycopg
        from psycopg.rows import dict_row

        conn = psycopg.connect(
            os.environ["DATABASE_URL"],
            row_factory=dict_row,
            options="-c search_path=lost_treasure",
        )
    else:
        path = Path(os.getenv("TREASURE_SQLITE", ROOT / ".runtime" / "demo.sqlite3"))
        path.parent.mkdir(exist_ok=True, parents=True)
        conn = sqlite3.connect(path, timeout=20, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
    try:
        if not prod():
            conn.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        yield Store(conn)
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def publish(db, content):
    version = uuid4().hex
    db.run(
        "INSERT INTO content_versions VALUES(?,?,?)",
        version,
        content.model_dump_json(),
        time.time(),
    )
    for key, r in content.riddles.items():
        db.run("INSERT INTO riddles VALUES(?,?,?,?)", version, key, r.prompt, r.answer)
    for key, p in {"tracking": content.tracking, **content.challenges}.items():
        db.run(
            "INSERT INTO puzzle_definitions VALUES(?,?,?,?)",
            version,
            key,
            p.prompt,
            p.answer,
        )
    return version


def make_room(db, room, password, version, draft):
    db.run(
        "INSERT INTO rooms(id,password_hash,version,draft,status,entry_open,announcement,started) VALUES(?,?,?,?,?,1,?,?)",
        room,
        hash_password(password),
        version,
        draft,
        "waiting",
        "Fair winds, crew. Your expedition awaits.",
        None,
    )


def initialize():
    if os.getenv("TREASURE_MODE", "local") not in ("local", "postgres"):
        raise RuntimeError("TREASURE_MODE must be local or postgres.")
    if prod() and len(os.getenv("TREASURE_ADMIN_PASSWORD", "")) < 14:
        raise RuntimeError(
            "Set a production organiser password of at least fourteen characters."
        )
    if not prod():
        with database() as db:
            pass
        path = os.getenv("TREASURE_SQLITE", ROOT / ".runtime" / "demo.sqlite3")
        with closing(sqlite3.connect(path)) as conn:
            conn.execute("PRAGMA journal_mode=WAL")
    with database(True) as db:
        if prod():
            db.run("CREATE SCHEMA IF NOT EXISTS lost_treasure")
            db.run("REVOKE ALL ON SCHEMA lost_treasure FROM PUBLIC")
        for statement in (
            (ROOT / "database/migrations/001_expedition.sql").read_text().split(";")
        ):
            if statement.strip():
                db.run(statement)
        for table, values in [
            ("characters", PIRATES.items()),
            ("objects", [(k, *v) for k, v in OBJECTS.items()]),
            ("chests", CHESTS.items()),
        ]:
            for row in values:
                db.run(
                    f"INSERT INTO {table} VALUES("
                    + ",".join("?" for _ in row)
                    + (") ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description"
                       if table == "objects" else ") ON CONFLICT DO NOTHING"),
                    *row,
                )
        # Historical results include wall-clock finish stamps but only whole active
        # seconds. Without past pauses the two timestamps recover full precision.
        for finish in db.rows(
            """SELECT c.team,c.finished,c.seconds,t.room,t.joined,r.started,r.paused_total,e.paused_before
               FROM completions c JOIN teams t ON c.team=t.id JOIN rooms r ON r.id=t.room
               LEFT JOIN entry_clocks e ON e.team=t.id LEFT JOIN finish_times f ON f.team=t.id
               WHERE f.team IS NULL"""
        ):
            duration = finish["seconds"]
            if finish["started"] is not None:
                if finish["paused_total"] == 0:
                    duration = max(0, finish["finished"] - finish["started"])
                elif not prod() and finish["room"] == "TIDES":
                    # Practice crews used to start at join. Include active time before join.
                    duration += max(0, finish["joined"] - finish["started"] - (finish["paused_before"] or 0))
            db.run("INSERT INTO finish_times VALUES(?,?) ON CONFLICT DO NOTHING",
                   finish["team"], round(duration * 1_000_000))
        admin = os.getenv("TREASURE_ADMIN_USER", PRACTICE_ORGANISER)
        if not db.one("SELECT id FROM organisers WHERE id=?", admin):
            db.run(
                "INSERT INTO organisers VALUES(?,?)",
                admin,
                hash_password(os.getenv("TREASURE_ADMIN_PASSWORD", PRACTICE_PASSWORD)),
            )
        if not db.one("SELECT id FROM content_versions LIMIT 1"):
            version = publish(db, DEFAULT)
            if not prod():
                make_room(db, "TIDES", "lantern", version, DEFAULT.model_dump_json())
        if not prod():
            tides = db.one("SELECT * FROM rooms WHERE id='TIDES'")
            # The old auto-started demo never had a published start approval.
            # Register its built-in rules once. Subsequent starts and pauses survive restarts.
            if tides and not db.one("SELECT room FROM scoring_approvals WHERE room='TIDES'"):
                if tides["started"] is not None:
                    old_clock = (tides["paused_at"] or time.time()) - tides["started"] - tides["paused_total"]
                    db.run("""UPDATE chest_attempts SET unlock_at=CASE WHEN unlock_at>? THEN unlock_at-? ELSE 0 END
                              WHERE unlock_at IS NOT NULL AND team IN (SELECT id FROM teams WHERE room='TIDES')""",
                           old_clock, old_clock)
                    db.run("""UPDATE rooms SET status='waiting',started=NULL,paused_at=NULL,paused_total=0
                              WHERE id='TIDES'""")
                db.run("INSERT INTO scoring_approvals VALUES('TIDES',?)", tides["version"])
