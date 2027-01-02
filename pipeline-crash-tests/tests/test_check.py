import pytest

from crashtests.check import check


def test_everything_arrived_once():
    outcome = check(range(3), [(0, 1), (1, 1), (2, 1)])
    assert outcome.correct
    assert outcome.rewritten == 0


def test_finds_lost_and_repeated_payments():
    outcome = check(range(4), [(0, 1), (2, 1), (2, 1), (2, 1)])
    assert outcome.lost == [1, 3]
    assert outcome.repeated == [2]
    assert not outcome.correct


def test_writing_again_in_place_is_correct():
    outcome = check(range(2), [(0, 1), (1, 2)])
    assert outcome.correct
    assert outcome.rewritten == 1


def test_rows_from_elsewhere_are_an_error():
    with pytest.raises(ValueError, match="never sent"):
        check(range(2), [(0, 1), (1, 1), (7, 1)])
