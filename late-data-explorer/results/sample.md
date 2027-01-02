# Results on the sample recording

Written by `npm run report`; do not edit by hand.

13108 events over 299.5 seconds, starting 2026-12-31T17:39:36.085Z.

## How late events are

Seconds behind the newest event time seen so far.

| Events | Median | 90% | 99% | 99.9% | Largest |
|---|---|---|---|---|---|
| 13108 | 0.0 | 2.0 | 6.0 | 18.0 | 44.0 |

## What each delay costs, with 10-second windows

A window is wrong if at least one of its events was dropped. The wait is the time from the end of a window to its result.

| Delay (s) | Events dropped | Wrong windows | Median wait (s) |
|---|---|---|---|
| 0 | 972 (7.42%) | 30 of 30 | 0.4 |
| 1 | 368 (2.81%) | 30 of 30 | 1.3 |
| 2 | 203 (1.55%) | 30 of 30 | 2.3 |
| 5 | 65 (0.50%) | 24 of 30 | 5.4 |
| 10 | 26 (0.20%) | 16 of 29 | 10.4 |
| 20 | 4 (0.03%) | 4 of 28 | 20.4 |
| 30 | 1 (0.01%) | 1 of 27 | 30.4 |
| 60 | 0 (0.00%) | 0 of 24 | 60.4 |

The longest wait that still left a wrong window, in steps of one second up to 60: 40 s.

## Correcting results instead of waiting

Every window gives its first result after a wait of 5 seconds. Late events may then correct it for some time, and each one gives a new result.

| Corrected for (s) | Events dropped | Windows wrong in the end | Windows corrected | Extra results |
|---|---|---|---|---|
| 0 | 65 | 24 of 30 | 0 | 0 |
| 5 | 26 | 16 of 30 | 19 | 39 |
| 10 | 10 | 8 of 30 | 23 | 55 |
| 30 | 1 | 1 of 30 | 24 | 64 |
| 60 | 0 | 0 of 30 | 24 | 65 |

## One event from the future

One more event is added in the middle of the sample, with a time ahead of its publishing time. The wait is 5 seconds. A window is lost if it gives no result at all.

| Added event | Events dropped | Windows lost |
|---|---|---|
| none | 65 (0.50%) | 0 of 30 |
| 10 seconds ahead | 235 (1.79%) | 0 of 30 |
| 1 minute ahead | 2326 (17.74%) | 5 of 30 |
| 10 minutes ahead | 6592 (50.29%) | 14 of 31 |
| 1 hour ahead | 6592 (50.29%) | 14 of 31 |
| 1 hour ahead, with events over 10 seconds ahead set aside | 65 (0.50%) | 0 of 30 |

No event in the sample itself has a time after it was published.

## One source goes quiet

The stream is split into four sources: Commons, Wikidata, English Wikipedia and all others. From the middle of the sample, Wikidata's events are held back for one minute and then arrive together. The wait is 5 seconds.

| Watermark | Events dropped | Windows wrong | Median time to a result (s) | Longest (s) |
|---|---|---|---|---|
| one for the whole stream | 637 (4.86%) | 24 of 30 | 5.4 | 5.7 |
| one per source | 35 (0.27%) | 18 of 29 | 6.6 | 57.0 |
| one per source, left out after 30 s of quiet | 611 (4.66%) | 23 of 29 | 6.3 | 26.9 |
| one per source, left out after 10 s of quiet | 616 (4.70%) | 23 of 29 | 6.3 | 9.4 |
| one per source, left out after 5 s of quiet | 616 (4.70%) | 23 of 29 | 6.3 | 9.4 |
| one per source, left out after 10 s of quiet, results corrected for 60 s | 0 (0.00%) | 0 of 29 | 6.3 | 9.4 |
