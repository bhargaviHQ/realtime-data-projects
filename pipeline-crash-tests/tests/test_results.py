"""The saved results, against what each design promises."""

import json

import pytest

from crashtests.designs import DESIGNS, READ
from crashtests.run import COUNT, OUT

RESULTS = json.loads(OUT.read_text())


def of(design):
    return [r for r in RESULTS if r["design"] == design]


@pytest.mark.parametrize("design", DESIGNS)
def test_every_step_was_followed_by_a_crash(design):
    assert [r["crash_after"] for r in of(design)] == [None, *DESIGNS[design].steps]
    for r in of(design):
        if r["crash_after"]:
            assert r["before"][-1]["step"] == r["crash_after"]


@pytest.mark.parametrize("design", DESIGNS)
def test_correct_without_a_crash_and_after_a_crash_that_only_read(design):
    for r in of(design):
        if r["crash_after"] in (None, READ):
            assert not r["lost"] and not r["repeated"]


@pytest.mark.parametrize("design", ["upsert", "one-transaction"])
def test_correct_after_every_crash(design):
    assert all(not r["lost"] and not r["repeated"] for r in of(design))


def test_order_decides_between_losing_and_repeating():
    assert any(r["lost"] for r in of("position-first")) and not any(r["repeated"] for r in of("position-first"))
    assert any(r["repeated"] for r in of("rows-first")) and not any(r["lost"] for r in of("rows-first"))


def test_the_last_step_reaches_the_last_payment():
    assert all((r["after"] or r["before"])[-1]["last"] == COUNT - 1 for r in RESULTS)
