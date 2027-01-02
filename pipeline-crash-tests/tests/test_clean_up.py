"""Needs the services; skipped when they are not running."""

import os

import psycopg
import pytest
from confluent_kafka import KafkaException
from confluent_kafka.admin import AdminClient

from crashtests import run
from crashtests.services import KAFKA, POSTGRES, TABLES


@pytest.fixture
def admin():
    admin = AdminClient({"bootstrap.servers": KAFKA, "log_level": 0})
    try:
        admin.list_topics(timeout=10 if "CRASHTESTS_KAFKA" in os.environ else 2)
        with psycopg.connect(POSTGRES, connect_timeout=2) as db:
            db.execute(TABLES)
    except (KafkaException, psycopg.OperationalError):
        if "CRASHTESTS_KAFKA" in os.environ:
            raise  # CI starts them, so there it is an error
        pytest.skip("Kafka and Postgres are not running")
    return admin


def left_behind(admin) -> list[str]:
    groups = admin.list_consumer_groups().result(10).valid
    names = [*admin.list_topics(timeout=10).topics, *(g.group_id for g in groups)]
    with psycopg.connect(POSTGRES) as db:
        for table in ("payments", "payments_by_key", "positions"):
            names += [name for (name,) in db.execute(f"select distinct run from {table}")]
    return [name for name in names if name.startswith("run-")]


@pytest.mark.parametrize("design", ["rows-first", "upsert", "one-transaction"])
def test_a_run_leaves_nothing_behind(admin, design):
    before = left_behind(admin)
    run.crash_test(design, "write half of the rows")
    assert left_behind(admin) == before


def test_a_run_that_fails_leaves_nothing_behind(admin, monkeypatch):
    before = left_behind(admin)

    def fail(*_):
        raise RuntimeError("the worker broke")

    monkeypatch.setattr(run, "start", fail)
    with pytest.raises(RuntimeError, match="the worker broke"):
        run.crash_test("rows-first", None)
    assert left_behind(admin) == before
