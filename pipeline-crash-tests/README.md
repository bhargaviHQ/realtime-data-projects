# Pipeline crash tests

What does a pipeline lose or repeat when it is killed in the middle of its work?

A small pipeline reads payments from Kafka in batches and writes them to Postgres. It is built in six ways that differ in when it saves its position. Each one is killed with `SIGKILL` after every single step, started again, and then the table is compared with what was sent, payment by payment.

**[Replay the crashes](https://bhargavihq.github.io/realtime-data-projects/pipeline-crash-tests/)**: choose a design and a moment, and watch what is lost or repeated. What comes next is in the [roadmap](ROADMAP.md).

## Results

50 payments in batches of 10, killed in the third batch.

| Design | Wrong after | What goes wrong |
|---|---|---|
| Kafka's timer saves the position, slow batch | 2 of 4 crashes | loses a batch |
| Kafka's timer saves the position, quick batch | 1 of 4 | repeats a batch |
| Save the position, then write | 2 of 4 | loses a batch |
| Write, then save the position | 1 of 4 | repeats a batch |
| Write by key, then save the position | 0 of 4 | nothing: a repeated payment replaces itself |
| Rows and position in one transaction | 0 of 3 | nothing |

- All six are correct as long as nothing crashes, so an ordinary test run would not tell them apart.
- The timer is the default setting. The same code can lose or repeat data, depending on whether the timer fires before or after the write.
- The two correct designs do not rely on Kafka. One makes repeating harmless, and the other saves the position where the rows are.

Every crash is listed in [results/crashes.md](results/crashes.md).

## Run it

Needs [uv](https://docs.astral.sh/uv/), Postgres, Java 17 or newer, and an unpacked [Kafka 4](https://kafka.apache.org/downloads) in `KAFKA_HOME`.

```bash
scripts/services.sh start                # a private Kafka and Postgres, on their own ports
uv run python -m crashtests.run          # all crashes, about half a minute
uv run python -m crashtests.report
uv run pytest && npm test
scripts/services.sh stop
```

## Limits

- Only the pipeline is killed. Kafka and Postgres keep running; killing them comes later.
- The timer results are for the Python client, which saves the position in the background. The Java client saves it inside `poll()`, so it behaves differently when each batch is finished before the next poll.
- One worker and one partition, so nothing here is caused by a rebalance.
- The payments are made up.

## Related work

- [A benchmark of fault recovery](https://arxiv.org/abs/2404.06203) injects failures into Flink, Kafka Streams and Spark, and measures how fast and how steadily they recover.
- [Jepsen](https://jepsen.io/analyses/bufstream-0.1.0) tests whether a Kafka-compatible broker keeps its promises. Here the broker is trusted, and the pipeline is tested.
- The [Kafka Cookbook](https://dsbasko.github.io/kafka-cookbook/en/03-consumer/03-02-offset-commits/) has a demo of one crash that repeats a batch.

A short search found nothing that kills the same pipeline after every step and compares designs.
