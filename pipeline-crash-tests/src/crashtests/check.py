"""Compare what arrived in the database with what was sent."""

from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass


@dataclass(frozen=True)
class Outcome:
    lost: list[int]
    repeated: list[int]  # payments with more than one row
    rewritten: int  # payments written again in place, which does no harm

    @property
    def correct(self) -> bool:
        return not self.lost and not self.repeated


def check(sent: Iterable[int], rows: Iterable[tuple[int, int]]) -> Outcome:
    """rows holds (payment, times written) for every row in the table."""
    sent = set(sent)
    rows = list(rows)
    copies = Counter(payment for payment, _ in rows)
    if unknown := set(copies) - sent:
        raise ValueError(f"rows that were never sent: {sorted(unknown)[:5]}")
    return Outcome(
        lost=sorted(sent - set(copies)),
        repeated=sorted(p for p, n in copies.items() if n > 1),
        rewritten=sum(times > 1 for _, times in rows),
    )
