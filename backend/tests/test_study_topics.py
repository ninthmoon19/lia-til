"""Study topics: private markdown lessons for the bootcamp, one row per topic."""

from fastapi.testclient import TestClient

import main
from db import SessionLocal
from models import ShadowHistory

ADMIN = {"x-admin-secret": "test-admin-secret"}
SCOPED = {"x-admin-secret": "test-daily-secret"}
client = TestClient(main.app)

TOPIC = {
    "title": "Why did signup get slow? (Big-O)",
    "body": "# T01\n\nSome **markdown**.",
    "week": 1,
    "n": 1,
    "goal": "Goal 2 · Big-O of everyday operations",
    "item_id": "bc-w01-g2",
    "mins": 135,
}


def put(slug, body=TOPIC, headers=ADMIN):
    return client.put(f"/api/study-topics/{slug}", json=body, headers=headers)


def test_every_route_needs_the_master_secret():
    for headers in ({}, SCOPED):
        assert client.get("/api/study-topics", headers=headers).status_code == 401
        assert client.get("/api/study-topics/w01-t01-big-o", headers=headers).status_code == 401
        assert put("w01-t01-big-o", headers=headers).status_code == 401
        assert client.delete("/api/study-topics/w01-t01-big-o", headers=headers).status_code == 401


def test_put_creates_then_replaces_and_the_list_leaves_bodies_out():
    r = put("w01-t01-big-o")
    assert r.status_code == 200, r.text
    assert r.json()["created"] is True
    assert "body" not in r.json()

    r = put("w01-t01-big-o", {**TOPIC, "title": "Renamed"})
    assert r.json()["created"] is False

    listed = client.get("/api/study-topics", headers=ADMIN).json()["topics"]
    assert [t["slug"] for t in listed] == ["w01-t01-big-o"]
    assert listed[0]["title"] == "Renamed"
    assert listed[0]["itemId"] == "bc-w01-g2"
    assert "body" not in listed[0]

    full = client.get("/api/study-topics/w01-t01-big-o", headers=ADMIN).json()
    assert full["body"] == TOPIC["body"]
    assert full["mins"] == 135


def test_list_is_ordered_by_week_then_position():
    put("w02-t01-later", {**TOPIC, "week": 2, "n": 1})
    put("w01-t02-second", {**TOPIC, "week": 1, "n": 2})
    put("w01-t01-first", {**TOPIC, "week": 1, "n": 1})
    listed = client.get("/api/study-topics", headers=ADMIN).json()["topics"]
    assert [t["slug"] for t in listed] == ["w01-t01-first", "w01-t02-second", "w02-t01-later"]


def test_bad_slugs_and_bad_bodies_are_rejected():
    assert put("Has_Caps").status_code == 422
    assert put("a" * 81).status_code == 422
    assert put("ok-slug", {**TOPIC, "body": ""}).status_code == 422
    assert put("ok-slug", {**TOPIC, "week": 0}).status_code == 422
    assert client.get("/api/study-topics", headers=ADMIN).json()["topics"] == []


def test_delete_removes_the_topic_and_keeps_a_snapshot():
    put("w01-t01-big-o")
    assert client.delete("/api/study-topics/w01-t01-big-o", headers=ADMIN).json() == {"deleted": "w01-t01-big-o"}
    assert client.get("/api/study-topics/w01-t01-big-o", headers=ADMIN).status_code == 404
    assert client.delete("/api/study-topics/w01-t01-big-o", headers=ADMIN).status_code == 404

    with SessionLocal() as session:
        rows = session.query(ShadowHistory).filter(ShadowHistory.kind == "study_topic").order_by(ShadowHistory.id).all()
    assert [r.op for r in rows] == ["put", "delete"]
    assert rows[-1].snapshot["body"] == TOPIC["body"]


def test_the_tool_handler_reports_errors_as_data():
    assert "error" in main._study_topic_put_from_tool("Bad Slug", dict(TOPIC))
    assert "error" in main._study_topic_put_from_tool("ok-slug", {**TOPIC, "mins": 9999})
    out = main._study_topic_put_from_tool("ok-slug", dict(TOPIC))
    assert out["created"] is True and out["slug"] == "ok-slug"


def test_study_topics_never_appear_on_the_public_notes_route():
    put("w01-t01-big-o")
    assert "w01-t01-big-o" not in client.get("/api/study-notes").text


# ---- the public switch ----------------------------------------------------------


def set_public(slug, on, headers=ADMIN):
    return client.patch(f"/api/study-topics/{slug}/visibility", json={"public": on}, headers=headers)


def test_a_new_topic_is_private_and_absent_from_the_public_routes():
    put("w01-t01-big-o")
    assert client.get("/api/study-topics", headers=ADMIN).json()["topics"][0]["public"] is False
    assert client.get("/api/public/study-topics").json() == {"topics": []}
    assert client.get("/api/public/study-topics/w01-t01-big-o").status_code == 404
    assert client.get("/api/public/study-topics/no-such-topic").status_code == 404


def test_the_switch_needs_the_master_secret():
    put("w01-t01-big-o")
    for headers in ({}, SCOPED):
        assert set_public("w01-t01-big-o", True, headers).status_code == 401
    assert client.get("/api/public/study-topics").json() == {"topics": []}
    assert set_public("no-such-topic", True).status_code == 404


def test_publishing_shows_only_that_topic_and_unpublishing_hides_it_again():
    put("w01-t01-big-o")
    put("w01-t02-private", {**TOPIC, "n": 2, "body": "SECRET resume line"})
    assert set_public("w01-t01-big-o", True).json()["public"] is True

    listed = client.get("/api/public/study-topics").json()["topics"]
    assert [t["slug"] for t in listed] == ["w01-t01-big-o"]
    assert "body" not in listed[0] and "itemId" not in listed[0] and "public" not in listed[0]
    full = client.get("/api/public/study-topics/w01-t01-big-o").json()
    assert full["body"] == TOPIC["body"] and "itemId" not in full
    assert client.get("/api/public/study-topics/w01-t02-private").status_code == 404
    assert "SECRET" not in client.get("/api/public/study-topics").text

    assert set_public("w01-t01-big-o", False).json()["public"] is False
    assert client.get("/api/public/study-topics/w01-t01-big-o").status_code == 404


def test_rewriting_a_topic_keeps_its_switch():
    put("w01-t01-big-o")
    set_public("w01-t01-big-o", True)
    put("w01-t01-big-o", {**TOPIC, "body": "second draft"})
    assert client.get("/api/public/study-topics/w01-t01-big-o").json()["body"] == "second draft"
