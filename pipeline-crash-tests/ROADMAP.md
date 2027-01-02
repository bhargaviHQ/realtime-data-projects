# Roadmap

Question: what does a pipeline lose or repeat when it is killed in the middle of its work, and which designs are safe wherever it happens?

## Stage 1: kill the pipeline

- [x] Look for existing work
- [x] A private Kafka and Postgres that start with one command, without Docker
- [x] Six designs, each killed after every step
- [x] Compare the table with what was sent, payment by payment
- [x] Run all crashes again in CI

## Stage 2: the page

- [ ] Choose a design and a moment to crash, and replay what happened step by step
- [ ] Show the saved position, the table, and what was lost or repeated
- [ ] Publish it next to the late data explorer

## Stage 3: harder cases

- [ ] Totals instead of rows: does writing by key still help?
- [ ] Kafka to Kafka with transactions
- [ ] The same with Flink's exactly-once sinks
- [ ] Kill Kafka or Postgres instead of the pipeline
- [ ] Two workers, and a rebalance in the middle of a batch

## Stage 4: findings

- [ ] Kill at random times, many times: how often does each design go wrong?
- [ ] Write up the findings
