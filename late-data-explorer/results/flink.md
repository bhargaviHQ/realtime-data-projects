# Comparison with Flink

Written by `npm run compare-flink`; do not edit by hand. Flink 1.20.6, on the sample recording.

With the watermark moved after every event, 1548 of 1548 windows have the same counted events, dropped events and number of results here and in Flink, over 47 settings.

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

## With corrections

10-second windows that a late event may still correct for some time after they close (Flink's allowed lateness). A window gives one result when it closes and one more for each correction.

| Wait (s) | Corrected for (s) | Dropped here | Dropped by Flink | Results here | Results from Flink |
|---|---|---|---|---|---|
| 0 | 5 | 65 | 65 | 938 | 938 |
| 0 | 10 | 26 | 26 | 977 | 977 |
| 0 | 30 | 1 | 1 | 1002 | 1002 |
| 0 | 60 | 0 | 0 | 1003 | 1003 |
| 2 | 5 | 39 | 39 | 195 | 195 |
| 2 | 10 | 18 | 18 | 216 | 216 |
| 2 | 30 | 1 | 1 | 233 | 233 |
| 2 | 60 | 0 | 0 | 234 | 234 |
| 5 | 5 | 26 | 26 | 70 | 70 |
| 5 | 10 | 10 | 10 | 86 | 86 |
| 5 | 30 | 1 | 1 | 95 | 95 |
| 5 | 60 | 0 | 0 | 96 | 96 |

## With one event from the future

The sample with one more event in the middle, whose time is an hour ahead. 13109 events, 10-second windows.

| Wait (s) | Dropped here | Dropped by Flink |
|---|---|---|
| 0 | 7050 | 7050 |
| 5 | 6592 | 6592 |
| 60 | 6554 | 6554 |

## With a source that goes quiet

Wikidata's events are held back for a minute in the middle of the sample. Flink combines the sources' watermarks with its own WatermarkOutputMultiplexer. 10-second windows, 5 seconds of waiting.

| Watermark | Quiet source left out after (s) | Corrected for (s) | Dropped here | Dropped by Flink | Results here | Results from Flink |
|---|---|---|---|---|---|---|
| one for the whole stream | never | 0 | 637 | 637 | 31 | 31 |
| one per source | never | 0 | 35 | 35 | 31 | 31 |
| one per source | 5 | 0 | 616 | 616 | 31 | 31 |
| one per source | 5 | 60 | 0 | 0 | 647 | 647 |
| one per source | 10 | 0 | 616 | 616 | 31 | 31 |
| one per source | 10 | 60 | 0 | 0 | 647 | 647 |
| one per source | 30 | 0 | 611 | 611 | 31 | 31 |
| one per source | 30 | 60 | 0 | 0 | 642 | 642 |
