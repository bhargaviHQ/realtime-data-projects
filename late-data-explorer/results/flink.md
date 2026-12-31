# Comparison with Flink

Written by `npm run compare-flink`; do not edit by hand. Flink 1.20.6, on the sample recording.

With the watermark moved after every event, 832 of 832 windows have the same counted and dropped events here and in Flink, over 24 settings.

The last column is Flink with the watermark moved every 200 ms, its default. The timer follows the publishing times in the recording, so that the result is the same on every run.

| Window (s) | Wait (s) | Dropped here | Dropped by Flink, every event | Dropped by Flink, every 200 ms |
|---|---|---|---|---|
| 5 | 0 | 1944 | 1944 | 1739 |
| 5 | 1 | 721 | 721 | 651 |
| 5 | 2 | 385 | 385 | 357 |
| 5 | 5 | 103 | 103 | 102 |
| 5 | 10 | 33 | 33 | 32 |
| 5 | 20 | 4 | 4 | 4 |
| 5 | 30 | 3 | 3 | 2 |
| 5 | 60 | 0 | 0 | 0 |
| 10 | 0 | 972 | 972 | 893 |
| 10 | 1 | 368 | 368 | 331 |
| 10 | 2 | 203 | 203 | 186 |
| 10 | 5 | 65 | 65 | 64 |
| 10 | 10 | 26 | 26 | 26 |
| 10 | 20 | 4 | 4 | 4 |
| 10 | 30 | 1 | 1 | 1 |
| 10 | 60 | 0 | 0 | 0 |
| 30 | 0 | 327 | 327 | 302 |
| 30 | 1 | 102 | 102 | 96 |
| 30 | 2 | 63 | 63 | 61 |
| 30 | 5 | 22 | 22 | 22 |
| 30 | 10 | 9 | 9 | 9 |
| 30 | 20 | 1 | 1 | 1 |
| 30 | 30 | 1 | 1 | 1 |
| 30 | 60 | 0 | 0 | 0 |
