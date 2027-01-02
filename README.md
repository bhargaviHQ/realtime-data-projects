# Real-time Data Projects

Streaming data engineering projects. Each one asks a question about real-time pipelines, measures the answer on real data, and publishes something you can open without installing anything: [all pages](https://bhargavihq.github.io/realtime-data-projects/).

| Project | Question | Status |
|---|---|---|
| [late-data-explorer](late-data-explorer/) | How long should a streaming count wait for late events? Measured on live Wikipedia edits. | [Live page](https://bhargavihq.github.io/realtime-data-projects/late-data-explorer/). On a 5-minute sample, waiting 5 seconds drops 0.5% of events but leaves 24 of 30 windows wrong |
| [pipeline-crash-tests](pipeline-crash-tests/) | What does a pipeline lose or repeat when it is killed in the middle of its work? | [Live page](https://bhargavihq.github.io/realtime-data-projects/pipeline-crash-tests/). Six designs killed after every step: only two are correct after every crash |
| transit-accuracy | How wrong are live bus and train arrival times, by route and hour? | Planned |
| streaming-sql | Can small models write correct windowed queries, checked by replaying recorded streams? | Planned |

## Conventions

- One folder per project, with its own README, roadmap and tests.
- Results tables are written by a script from recorded data, never typed by hand.
- No personal data or secrets: `scripts/check_privacy.py` fails CI if a file contains an email address, a home-directory path or an access token.

## Earlier streaming work

- [flink-opensky-vector-stream](https://github.com/bhargaviHQ/flink-opensky-vector-stream): live flight tracking with Kafka, Flink, ClickHouse and Grafana.
- [gdelt-vector-stream](https://github.com/bhargaviHQ/gdelt-vector-stream): world news events, embedded and searchable.

Machine learning projects are in [huggingface-projects](https://github.com/bhargaviHQ/huggingface-projects).
