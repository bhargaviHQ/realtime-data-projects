"""The designs under test: which steps each takes for a batch, and in which order.

A worker reads payments from Kafka in batches and writes them to Postgres. After a crash it starts
again from the last saved position, so what matters is the order of saving and writing.
"""

from dataclasses import dataclass

READ = "read the batch"
TIMER = "timer saves the position"
SAVE = "save the position"
HALF = "write half of the rows"
ROWS = "commit the rows"
ROWS_AND_POSITION = "commit the rows and the position"


@dataclass(frozen=True)
class Design:
    title: str
    steps: tuple[str, ...]
    upsert: bool = False  # writing a payment again replaces it instead of adding a row
    position_in_database: bool = False

    @property
    def auto_commit(self) -> bool:
        return TIMER in self.steps


DESIGNS = {
    "timer-slow": Design("Kafka's timer saves the position, slow batch", (READ, TIMER, HALF, ROWS)),
    "timer-quick": Design("Kafka's timer saves the position, quick batch", (READ, HALF, ROWS, TIMER)),
    "position-first": Design("Save the position, then write", (READ, SAVE, HALF, ROWS)),
    "rows-first": Design("Write, then save the position", (READ, HALF, ROWS, SAVE)),
    "upsert": Design("Write by key, then save the position", (READ, HALF, ROWS, SAVE), upsert=True),
    "one-transaction": Design(
        "Rows and position in one transaction", (READ, HALF, ROWS_AND_POSITION), position_in_database=True
    ),
}
