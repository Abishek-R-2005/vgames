"""Run a 100-crew loopback burst against a new disposable database."""

import asyncio
import json
import statistics
import time
import httpx
from qa_services import services, ROOT


async def event(api):
    delays = []
    start = time.perf_counter()
    async with httpx.AsyncClient(
        base_url=api,
        timeout=90,
        trust_env=False,
        limits=httpx.Limits(max_connections=105, max_keepalive_connections=100),
    ) as c:

        async def req(method, path, **kw):
            t = time.perf_counter()
            r = await c.request(method, path, **kw)
            r.raise_for_status()
            delays.append(time.perf_counter() - t)
            return r.json()

        async def join(i):
            d = await req(
                "POST",
                "/api/join",
                json=dict(team=f"Load crew {i:03}", room="TIDES", password="lantern"),
            )
            return {"Authorization": "Bearer " + d["token"]}

        crews = await asyncio.gather(*(join(i) for i in range(100)))

        async def play(h):
            await req("POST", "/api/character", headers=h, json={"pirate": "queen"})
            for kind, target, answer in [
                ("collect", "cup", ""),
                ("discover", "water", ""),
                ("unlock", "water", "cup"),
            ]:
                await req(
                    "POST",
                    "/api/action",
                    headers=h,
                    json=dict(kind=kind, target=target, answer=answer),
                )
            s = await req("GET", "/api/state", headers=h)
            assert (
                s["fragments"] == ["water"]
                and s["points"] == 100
                and s["inventory"] == []
            )

        await asyncio.gather(*(play(h) for h in crews))
        board = await req("GET", "/api/board/TIDES")
        assert len(board["teams"]) == 100
    return {
        "crews": 100,
        "requests": len(delays),
        "errors": 0,
        "seconds": round(time.perf_counter() - start, 2),
        "median_ms": round(statistics.median(delays) * 1000),
        "p95_ms": round(sorted(delays)[int(len(delays) * 0.95)] * 1000),
    }


if __name__ == "__main__":
    with services() as (api, _):
        result = asyncio.run(event(api))
    print(json.dumps(result))
    (ROOT / ".runtime" / "load-results.json").write_text(json.dumps(result))
