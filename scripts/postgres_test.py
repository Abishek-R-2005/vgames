"""Verify migrations, closed-by-default roles and the full rules engine on disposable PostgreSQL."""

import os
import secrets
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import quote
from unittest.mock import patch
from qa_services import ROOT, port

sys.path.insert(0, str(ROOT))
import psycopg
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.content import DEFAULT
from backend.app.db import initialize


def verify():
    binary = Path(
        os.environ.get(
            "TREASURE_PG_BIN",
            ROOT
            / ".runtime/postgres-tools/node_modules/@embedded-postgres/windows-x64/native/bin",
        )
    )
    with tempfile.TemporaryDirectory() as scratch:
        root = Path(scratch)
        data = root / "db"
        secret = secrets.token_urlsafe(28)
        pw = root / "bootstrap"
        pw.write_text(secret)
        n = port()

        def run(cmd, *args):
            print(
                cmd,
                args[-1] if cmd == "pg_ctl" else "initializing temporary cluster",
                flush=True,
            )
            with (root / "control.log").open("ab") as log:
                subprocess.run(
                    [str(binary / cmd), *map(str, args)],
                    check=True,
                    stdout=log,
                    stderr=log,
                    timeout=90,
                )

        run(
            "initdb",
            "-D",
            data,
            "-U",
            "expedition",
            "--pwfile",
            pw,
            "-A",
            "scram-sha-256",
            "--encoding=UTF8",
            "--locale=C",
        )
        run(
            "pg_ctl",
            "-D",
            data,
            "-l",
            root / "pg.log",
            "-o",
            f"-h 127.0.0.1 -p {n}",
            "-w",
            "start",
        )
        try:
            url = f"postgresql://expedition:{quote(secret)}@127.0.0.1:{n}/postgres"
            with (
                patch.dict(
                    os.environ,
                    {
                        "TREASURE_MODE": "postgres",
                        "DATABASE_URL": url,
                        "TREASURE_ADMIN_USER": "test-master",
                        "TREASURE_ADMIN_PASSWORD": secret,
                    },
                ),
                TestClient(app) as c,
            ):
                initialize()

                def req(method, path, headers=None, j=None, code=200):
                    r = c.request(method, "/api/" + path, headers=headers, json=j)
                    assert r.status_code == code, (path, r.text)
                    return r.json()

                assert req("GET", "health")["demo"] is None
                token = req(
                    "POST",
                    "admin/login",
                    j={"username": "test-master", "password": secret},
                )["token"]
                a = {"Authorization": "Bearer " + token}
                assert req("GET", "admin/rooms", a) == []
                req(
                    "POST",
                    "admin/rooms",
                    a,
                    {"room": "TRIAL", "password": "trial-pass"},
                )
                cmd = "admin/rooms/TRIAL/command"
                req("POST", cmd, a, {"command": "start"}, 409)
                req("POST", cmd, a, {"command": "publish"})
                req("POST", cmd, a, {"command": "start"})
                token = req(
                    "POST",
                    "join",
                    j={
                        "room": "TRIAL",
                        "password": "trial-pass",
                        "team": "Postgres crew",
                    },
                )["token"]
                h = {"Authorization": "Bearer " + token}
                req("POST", "character", h, {"pirate": "navigator"})

                def act(k, t="", v=""):
                    return req(
                        "POST", "action", h, {"kind": k, "target": t, "answer": v}
                    )["state"]

                for key, r in DEFAULT.riddles.items():
                    act("collect", r.answer)
                    act("discover", key)
                    act("unlock", key, r.answer)
                act("tracking", "", DEFAULT.tracking.answer)
                act("enter")
                for k, p in DEFAULT.challenges.items():
                    act("solve", k, p.answer)
                result = act(
                    "vault",
                    "",
                    "".join(DEFAULT.challenges[str(i)].digit for i in range(1, 5)),
                )
                assert result["completed"] and result["points"] == 1250
                with psycopg.connect(url) as conn:
                    conn.execute("CREATE ROLE qa_unprivileged")
                    assert not conn.execute(
                        "SELECT has_schema_privilege('qa_unprivileged','lost_treasure','USAGE')"
                    ).fetchone()[0]
                print(
                    "PostgreSQL migration replay, private schema, organiser approval and three-round voyage passed."
                )
        finally:
            run("pg_ctl", "-D", data, "-m", "fast", "-w", "stop")


if __name__ == "__main__":
    verify()
