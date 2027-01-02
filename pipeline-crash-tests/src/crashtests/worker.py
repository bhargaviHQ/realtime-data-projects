"""The pipeline itself, as its own process, so that it can be killed.

python -m crashtests.worker RUN DESIGN COUNT BATCH [CRASH_BATCH CRASH_AFTER_STEP]

Prints one JSON line for each step it finishes. With a crash given, it kills itself with SIGKILL
right after that step: nothing is flushed, closed or rolled back by the process.
"""

import json
import os
import signal
import sys
import time

import psycopg
from confluent_kafka import Consumer, KafkaError, KafkaException, TopicPartition

from crashtests.designs import DESIGNS, HALF, READ, ROWS, ROWS_AND_POSITION, SAVE, TIMER
from crashtests.services import KAFKA, POSTGRES

TIMEOUT_S = 20
# A Kafka that has just started answers with these until it has set up its store of positions.
NOT_READY = {
    KafkaError.NOT_COORDINATOR,
    KafkaError.COORDINATOR_NOT_AVAILABLE,
    KafkaError.COORDINATOR_LOAD_IN_PROGRESS,
}


class Worker:
    def __init__(self, run: str, design: str, count: int, batch: int, crash: tuple[int, str] | None):
        self.run, self.design, self.count, self.batch, self.crash = run, DESIGNS[design], count, batch, crash
        self.db = psycopg.connect(POSTGRES)
        self.consumer = Consumer({
            "bootstrap.servers": KAFKA,
            "group.id": run,
            "enable.auto.commit": self.design.auto_commit,
            "auto.commit.interval.ms": 500,
            "auto.offset.reset": "earliest",
        })
        self.position = self.saved_position()
        self.consumer.assign([TopicPartition(run, 0, self.position)])

    def saved_position(self) -> int:
        if self.design.position_in_database:
            row = self.db.execute("select next_offset from positions where run = %s", [self.run]).fetchone()
            self.db.commit()
            return row[0] if row else 0
        deadline = time.monotonic() + TIMEOUT_S
        while True:
            try:
                saved = self.consumer.committed([TopicPartition(self.run, 0)], timeout=TIMEOUT_S)[0]
                return max(0, saved.offset)  # negative when nothing was saved yet
            except KafkaException as problem:
                if problem.args[0].code() not in NOT_READY or time.monotonic() > deadline:
                    raise
                time.sleep(0.2)

    def work(self) -> None:
        while self.position < self.count:
            if self.design.auto_commit:
                # Start right after the timer has fired, so that it does not fire again by chance
                # in the middle of a quick batch.
                self.wait_for_timer()
            number = self.position // self.batch
            self.messages = []
            for step in self.design.steps:
                self.take(step)
                self.done(number, step)
        self.consumer.close()

    def take(self, step: str) -> None:
        if step == READ:
            self.read()
        elif step == TIMER:
            self.wait_for_timer()
        elif step == SAVE:
            self.consumer.commit(offsets=[TopicPartition(self.run, 0, self.position)], asynchronous=False)
        elif step == HALF:
            self.write(self.messages[: len(self.messages) // 2])
        elif step in (ROWS, ROWS_AND_POSITION):
            self.write(self.messages[len(self.messages) // 2 :])
            if step == ROWS_AND_POSITION:
                self.db.execute(
                    "insert into positions values (%s, %s) on conflict (run) do update set next_offset = excluded.next_offset",
                    [self.run, self.position],
                )
            self.db.commit()

    def read(self) -> None:
        deadline = time.monotonic() + TIMEOUT_S
        # up to the end of this batch, also when starting in the middle of one
        wanted = min(self.batch - self.position % self.batch, self.count - self.position)
        while len(self.messages) < wanted:
            if time.monotonic() > deadline:
                raise TimeoutError(f"{len(self.messages)} of {wanted} messages arrived")
            for message in self.consumer.consume(wanted - len(self.messages), timeout=1):
                if message.error():
                    raise RuntimeError(message.error())
                self.messages.append(message)
        self.position = self.messages[-1].offset() + 1

    def write(self, messages) -> None:
        rows = [(self.run, int(m.value())) for m in messages]
        with self.db.cursor() as cursor:
            if self.design.upsert:
                cursor.executemany(
                    "insert into payments_by_key values (%s, %s, 1)"
                    " on conflict (run, payment) do update set times = payments_by_key.times + 1",
                    rows,
                )
            else:
                cursor.executemany("insert into payments values (%s, %s)", rows)

    def wait_for_timer(self) -> None:
        deadline = time.monotonic() + TIMEOUT_S
        while self.saved_position() < self.position:
            if time.monotonic() > deadline:
                raise TimeoutError("the timer did not save the position")
            time.sleep(0.02)

    def done(self, batch: int, step: str) -> None:
        payments = [int(m.value()) for m in self.messages]
        print(json.dumps({"batch": batch, "step": step, "first": payments[0], "last": payments[-1]}), flush=True)
        if self.crash == (batch, step):
            os.kill(os.getpid(), signal.SIGKILL)


def main() -> None:
    run, design, count, batch, *crash = sys.argv[1:]
    Worker(run, design, int(count), int(batch), (int(crash[0]), crash[1]) if crash else None).work()


if __name__ == "__main__":
    main()
