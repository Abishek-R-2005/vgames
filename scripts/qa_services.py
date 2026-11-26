"""Disposable real HTTP services for load and browser tests."""

import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

sys.stdout.reconfigure(errors="replace")
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def ready(url, proc):
    for _ in range(140):
        if proc.poll() is not None:
            raise RuntimeError("Test server exited")
        try:
            with urllib.request.urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.2)
    raise RuntimeError("Service unavailable: " + url)


@contextmanager
def services(frontend=False, start_demo=True):
    with tempfile.TemporaryDirectory() as folder:
        n = port()
        api = f"http://127.0.0.1:{n}"
        web = None
        env = {
            **os.environ,
            "TREASURE_MODE": "local",
            "TREASURE_SQLITE": str(Path(folder) / "test.sqlite3"),
            "TREASURE_API": api,
            "NO_PROXY": "127.0.0.1,localhost",
        }
        processes = []
        with open(Path(folder) / "servers.log", "w+", encoding="utf-8") as log:
            try:

                def start(cmd, cwd):
                    p = subprocess.Popen(
                        cmd,
                        cwd=cwd,
                        env=env,
                        stdout=log,
                        stderr=log,
                        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                    )
                    processes.append(p)
                    return p

                ready(
                    api + "/api/health",
                    start(
                        [
                            sys.executable,
                            "-m",
                            "uvicorn",
                            "app.main:app",
                            "--host",
                            "127.0.0.1",
                            "--port",
                            str(n),
                            "--timeout-keep-alive",
                            "30",
                        ],
                        ROOT / "backend",
                    ),
                )
                if start_demo:
                    import httpx
                    with httpx.Client(base_url=api, trust_env=False) as client:
                        login = client.post("/api/admin/login", json={"username": "harbourmaster", "password": "BrassCompass!"})
                        login.raise_for_status()
                        client.post("/api/admin/rooms/TIDES/command", json={"command": "start"},
                                    headers={"Authorization": "Bearer " + login.json()["token"]}).raise_for_status()
                if frontend:
                    n = port()
                    web = f"http://127.0.0.1:{n}"
                    ready(
                        web,
                        start(
                            [
                                "node",
                                "node_modules/vite/bin/vite.js",
                                "preview",
                                "--host",
                                "127.0.0.1",
                                "--strictPort",
                                "--port",
                                str(n),
                            ],
                            ROOT / "frontend",
                        ),
                    )
                yield api, web
            except BaseException:
                log.flush()
                log.seek(0)
                print(log.read()[-1800:])
                raise
            finally:
                for p in reversed(processes):
                    if p.poll() is None:
                        if os.name == "nt":
                            subprocess.run(
                                ["taskkill", "/PID", str(p.pid), "/T", "/F"],
                                capture_output=True,
                            )
                        else:
                            p.terminate()
                    p.wait(timeout=15)
