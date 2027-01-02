"""Kill every design after every step, start it again, and check the table.

python -m crashtests.run     # writes results/crashes.json
"""

import json
import signal
import subprocess
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import psycopg
from confluent_kafka import KafkaError, KafkaException, Producer
from confluent_kafka.admin import AdminClient, NewTopic

from crashtests.check import check
from crashtests.designs import DESIGNS
from crashtests.services import KAFKA, POSTGRES, TABLES

COUNT, BATCH, CRASH_BATCH = 50, 10, 2
AT_ONCE = 4
OUT = Path(__file__).parents[2] / "results" / "crashes.json"


def send(run: str) -> None:
    admin = AdminClient({"bootstrap.servers": KAFKA})  # has to outlive the request
    admin.create_topics([NewTopic(run, 1, 1)])[run].result(20)
    producer = Producer({"bootstrap.servers": KAFKA, "enable.idempotence": True})
    for payment in range(COUNT):
        producer.produce(run, str(payment), partition=0)
    if producer.flush(20):
        raise TimeoutError("not all payments were sent")


def clean_up(run: str) -> None:
    """Remove the run's topic, saved position and rows. Each may be missing if the run failed early."""
    admin = AdminClient({"bootstrap.servers": KAFKA})
    for name, request, missing in (
        ("topic", admin.delete_topics([run])[run], KafkaError.UNKNOWN_TOPIC_OR_PART),
        ("position", admin.delete_consumer_groups([run])[run], KafkaError.GROUP_ID_NOT_FOUND),
    ):
        try:
            request.result(20)
        except KafkaException as problem:
            if problem.args[0].code() != missing:
                raise RuntimeError(f"could not remove the {name} of {run}") from problem
    with psycopg.connect(POSTGRES) as db:
        for table in ("payments", "payments_by_key", "positions"):
            db.execute(f"delete from {table} where run = %s", [run])


def start(run: str, design: str, crash: tuple = ()) -> tuple[int, list[dict]]:
    command = [sys.executable, "-m", "crashtests.worker", run, design, str(COUNT), str(BATCH), *map(str, crash)]
    done = subprocess.run(command, capture_output=True, text=True, timeout=90)
    if done.returncode not in (0, -signal.SIGKILL):
        raise RuntimeError(f"{design} {crash}: {done.stderr[-2000:]}")
    return done.returncode, [json.loads(line) for line in done.stdout.splitlines()]


def crash_test(design: str, step: str | None) -> dict:
    """step is the last one finished before the crash; None runs without a crash."""
    run = f"run-{uuid.uuid4().hex}"
    try:
        return crash_and_check(run, design, step)
    finally:
        clean_up(run)


def crash_and_check(run: str, design: str, step: str | None) -> dict:
    send(run)
    first, before = start(run, design, (CRASH_BATCH, step) if step else ())
    if first != (-signal.SIGKILL if step else 0):
        raise RuntimeError(f"{design}, {step}: the first worker ended with {first}")
    after = []
    if step:
        second, after = start(run, design)
        if second:
            raise RuntimeError(f"{design}, {step}: the second worker ended with {second}")
    table = "select payment, times from payments_by_key" if DESIGNS[design].upsert else "select payment, 1 from payments"
    with psycopg.connect(POSTGRES) as db:
        outcome = check(range(COUNT), db.execute(f"{table} where run = %s", [run]).fetchall())
    return {
        "design": design,
        "crash_after": step,
        "lost": outcome.lost,
        "repeated": outcome.repeated,
        "rewritten": outcome.rewritten,
        "before": before,
        "after": after,
    }


def main() -> None:
    with psycopg.connect(POSTGRES) as db:
        db.execute(TABLES)
    plan = [(name, step) for name, design in DESIGNS.items() for step in (None, *design.steps)]
    with ThreadPoolExecutor(AT_ONCE) as pool:
        results = list(pool.map(lambda job: crash_test(*job), plan))
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text("[\n" + ",\n".join(json.dumps(r) for r in results) + "\n]\n")
    for r in results:
        print(f"{r['design']:16} {r['crash_after'] or 'no crash':34} lost {len(r['lost']):2} repeated {len(r['repeated']):2} rewritten {r['rewritten']:2}")


if __name__ == "__main__":
    main()
