"""Launch Path storage: the per-day results go into daily_logs as one section
(written without disturbing the rest of the day), and the plan's ticks and
settings, plus an edited plan, are one small document behind the master secret."""

from fastapi.testclient import TestClient

import main

ADMIN = {"x-admin-secret": "test-admin-secret"}
SCOPED = {"x-admin-secret": "test-daily-secret"}
client = TestClient(main.app)

SETTINGS = {"start": "2026-11-18", "days": [14, 14, 14, 17], "hours": 6, "dayStart": "09:00", "dailyNew": 4, "goal": 220}


def put_section(date, heading, content, headers=ADMIN):
    return client.put(f"/api/daily-log/{date}/section", json={"heading": heading, "content": content}, headers=headers)


# ---- one-section upsert -------------------------------------------------------


def test_section_upsert_creates_a_private_only_day():
    r = put_section("2026-11-18", "Launch Path", "- New problems: 4")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["created"] is True
    assert body["week"] == "W47"
    assert body["sections"] == {"Launch Path": "- New problems: 4"}
    # A day holding only private sections never reaches the public timeline.
    assert client.get("/api/daily-log").json() == []


def test_section_upsert_keeps_the_rest_of_the_day():
    day = {"week": "W47", "done": ["Two Sum"], "summary": "Hashing day", "sections": {"Tech": "notes"}, "tags": ["code"]}
    assert client.put("/api/daily-log/2026-11-18", json=day, headers=ADMIN).status_code == 200

    put_section("2026-11-18", "Launch Path", "- New problems: 2")
    r = put_section("2026-11-18", "Launch Path", "- New problems: 5")
    assert r.json()["created"] is False

    stored = client.get("/api/daily-log/2026-11-18", headers=ADMIN).json()
    assert stored["sections"] == {"Tech": "notes", "Launch Path": "- New problems: 5"}
    assert stored["done"] == ["Two Sum"] and stored["summary"] == "Hashing day"
    # The curated public entry is unchanged and still has no sections.
    public = client.get("/api/daily-log").json()
    assert len(public) == 1 and "sections" not in public[0]
    assert public[0]["summary"] == "Hashing day"


def test_section_upsert_is_gated_and_validated():
    assert put_section("2026-11-18", "Launch Path", "x", headers={}).status_code == 401
    assert put_section("2026-11-18", "Launch Path", "x", headers=SCOPED).status_code == 200
    assert put_section("18-11-2026", "Launch Path", "x").status_code == 400
    assert put_section("2026-11-18", "", "x").status_code == 422


# ---- plan state ---------------------------------------------------------------


def test_launch_path_starts_empty():
    r = client.get("/api/launch-path", headers=ADMIN)
    assert r.status_code == 200
    assert r.json() == {"done": [], "settings": None, "plan": None, "updatedAt": None}


def test_settings_round_trip():
    r = client.patch("/api/launch-path", json={"settings": SETTINGS}, headers=ADMIN)
    assert r.status_code == 200, r.text
    got = client.get("/api/launch-path", headers=ADMIN).json()
    assert got["settings"] == SETTINGS
    assert got["updatedAt"]


def test_ticks_are_idempotent_and_independent():
    for body in (
        {"tick": {"id": "p1-py", "done": True}},
        {"tick": {"id": "p1-hash", "done": True}},
        {"tick": {"id": "p1-py", "done": True}},  # repeat: no duplicate
        {"tick": {"id": "p1-hash", "done": False}},
    ):
        assert client.patch("/api/launch-path", json=body, headers=ADMIN).status_code == 200
    assert client.get("/api/launch-path", headers=ADMIN).json()["done"] == ["p1-py"]

    # A settings write leaves the ticks alone.
    client.patch("/api/launch-path", json={"settings": SETTINGS}, headers=ADMIN)
    assert client.get("/api/launch-path", headers=ADMIN).json()["done"] == ["p1-py"]


def test_launch_path_is_master_only_and_validated():
    assert client.get("/api/launch-path", headers=SCOPED).status_code == 401
    assert client.patch("/api/launch-path", json={"tick": {"id": "p1-py", "done": True}}, headers=SCOPED).status_code == 401
    bad = [
        {**SETTINGS, "days": []},
        {**SETTINGS, "days": [14] * 9},
        {**SETTINGS, "days": [0, 14, 14, 17]},
        {**SETTINGS, "hours": 20},
        {**SETTINGS, "start": "Nov 18"},
    ]
    for s in bad:
        assert client.patch("/api/launch-path", json={"settings": s}, headers=ADMIN).status_code == 422, s
    assert client.patch("/api/launch-path", json={"tick": {"id": "DROP TABLE", "done": True}}, headers=ADMIN).status_code == 422


PLAN = {"phases": [
    {"id": "p1", "name": "Arrays", "tag": "Warm-up", "why": "", "interview": False,
     "items": [{"id": "it-a", "track": "DSA", "title": "Two pointers", "detail": "10 problems"}]},
    {"id": "ph-x", "name": "Mocks", "interview": True, "items": []},
]}


def test_plan_round_trip_and_reset():
    client.patch("/api/launch-path", json={"tick": {"id": "it-a", "done": True}}, headers=ADMIN)
    r = client.patch("/api/launch-path", json={"plan": PLAN, "settings": {**SETTINGS, "days": [10, 20]}}, headers=ADMIN)
    assert r.status_code == 200
    got = client.get("/api/launch-path", headers=ADMIN).json()
    assert [p["id"] for p in got["plan"]["phases"]] == ["p1", "ph-x"]
    assert got["plan"]["phases"][1]["tag"] == ""  # defaults filled in
    assert got["settings"]["days"] == [10, 20]
    assert "it-a" in got["done"]
    # A tick or a settings write leaves the plan alone; an explicit null resets it.
    client.patch("/api/launch-path", json={"tick": {"id": "it-a", "done": False}}, headers=ADMIN)
    assert client.get("/api/launch-path", headers=ADMIN).json()["plan"] is not None
    client.patch("/api/launch-path", json={"plan": None}, headers=ADMIN)
    assert client.get("/api/launch-path", headers=ADMIN).json()["plan"] is None


def test_plan_is_validated():
    one = PLAN["phases"][0]
    bad = [
        {"phases": []},
        {"phases": [one, one]},  # duplicate ids
        {"phases": [{**one, "name": ""}]},
        {"phases": [{**one, "items": [{**one["items"][0], "track": "MATH"}]}]},
        {"phases": [{**one, "id": "Bad Id"}]},
    ]
    for p in bad:
        assert client.patch("/api/launch-path", json={"plan": p}, headers=ADMIN).status_code == 422, p
    assert client.patch("/api/launch-path", json={"plan": PLAN}, headers=SCOPED).status_code == 401


# ---- set_launch_plan (the MCP tool's core) ---------------------------------------

WEEK = {"id": "bc-w01", "name": "Week 1 · Dec 4–10", "tag": "Bootcamp", "why": "aim", "interview": False,
        "items": [{"id": "bc-w01-g1", "track": "SWE", "title": "G1 · Python", "detail": "3/3 unseen"}]}


def test_set_launch_plan_replaces_plan_and_keeps_ticks_and_settings():
    client.patch("/api/launch-path", json={"settings": SETTINGS, "tick": {"id": "p1-py", "done": True}}, headers=ADMIN)
    out = main._launch_plan_set([WEEK], [7], "2026-12-04")
    assert "error" not in out, out
    got = client.get("/api/launch-path", headers=ADMIN).json()
    assert [p["id"] for p in got["plan"]["phases"]] == ["bc-w01"]
    assert got["settings"] == {**SETTINGS, "days": [7], "start": "2026-12-04"}
    assert got["done"] == ["p1-py"]
    # Omitting start keeps the stored one.
    main._launch_plan_set([WEEK, {**WEEK, "id": "bc-w02", "items": []}], [7, 7])
    assert client.get("/api/launch-path", headers=ADMIN).json()["settings"]["start"] == "2026-12-04"


def test_set_launch_plan_without_stored_settings_uses_the_web_defaults():
    out = main._launch_plan_set([WEEK], [7], "2026-12-04")
    assert out["settings"] == {"start": "2026-12-04", "days": [7], "hours": 6, "dayStart": "09:00", "dailyNew": 4, "goal": 220}


def test_set_launch_plan_refuses_bad_input_and_stores_nothing():
    for phases, days, start in (
        ([WEEK], [7, 7], None),  # day count mismatch
        ([WEEK, WEEK], [7, 7], None),  # duplicate ids
        ([{**WEEK, "id": "Bad Id"}], [7], None),
        ([WEEK], [0], None),
        ([WEEK], [7], "Dec 4"),
        ([], [], None),
    ):
        assert "error" in main._launch_plan_set(phases, days, start), (phases, days, start)
    assert client.get("/api/launch-path", headers=ADMIN).json()["plan"] is None


def test_set_launch_plan_is_shadow_backed_up():
    main._launch_plan_set([WEEK], [7], "2026-12-04")
    main._launch_plan_set([{**WEEK, "name": "Renamed"}], [7])
    with main.SessionLocal() as s:
        n = s.execute(main.text("select count(*) from shadow_history where kind = 'launch_path'")).scalar()
    assert n >= 2
