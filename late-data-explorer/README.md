# Late data explorer

How long should a streaming count wait for late events, and what does each extra second buy?

A pipeline that counts events per window has to decide when a window is finished. Decide early and late events are dropped, so the count is wrong. Wait longer and the count is right but old. This project measures that trade on real Wikipedia edits.

**[Open the page](https://bhargavihq.github.io/realtime-data-projects/late-data-explorer/)**: move the sliders on a recorded sample, or switch to the live stream. What comes next is in the [roadmap](ROADMAP.md).

## First results

From a 5-minute sample of 13,108 changes, counted in 10-second windows:

- With no waiting, 7.42% of events are dropped and all 30 windows are wrong.
- Waiting 5 seconds drops only 0.50% of events, but 24 of 30 windows are still wrong. A small share of lost events is spread over most windows.
- Every wait up to 40 seconds leaves at least one wrong window. From 41 seconds on there are none, and then results come about 41 seconds after the window ends.

The full table is in [results/sample.md](results/sample.md). This is one short recording, so the numbers will differ at other hours.

## Correct it later instead

A pipeline can also give a result early and correct it when late events arrive. On the same sample, with a first result after 5 seconds:

- Accepting corrections for 60 seconds leaves no window wrong, and nobody waits a minute for the first result.
- The price is extra results: 65 corrections, spread over 24 of 30 windows. Whatever reads the results has to replace a count it already has.

## One wrong clock is enough

The watermark follows the newest event time, so an event from a device whose clock is ahead moves it for good. Adding one event from an hour ahead to the middle of the sample, with a wait of 5 seconds:

- 50.29% of events are dropped: nearly everything that comes after it. 14 of 31 windows give no result at all.
- Waiting 60 seconds hardly helps. Flink drops the same events, 6,554 even with that wait.
- Setting aside events more than 10 seconds ahead of their publishing time gives the normal results back. An event less than 10 seconds ahead still gets through, and does a little damage.

## Checked against Flink

The same recording runs through Flink 1.20.6, using its own watermarks and windows. All 1,300 windows, over 39 settings, have the same counted events, dropped events and number of results. Twelve of the settings use corrections, which Flink calls allowed lateness, and three include an event from the future.

That is with the watermark moved after every event. By default Flink moves it every 200 ms, which gives late events a little more time: with 10-second windows and no waiting it drops 893 events instead of 972. With a wait of 5 seconds the difference is one event. The table is in [results/flink.md](results/flink.md).

## Run it

Needs Node 22 or newer, and nothing to install. The Flink job also needs Java 17 or newer and Maven.

```bash
npm test                                                          # tests
npm run report                                                    # results from the sample
npm run record -- --seconds 60 --out recordings/today.csv         # record the live stream
npm run flink && npm run compare-flink                            # run Flink and compare
python3 -m http.server                                            # the page, at http://localhost:8000
```

## Recordings at other hours

The [record workflow](../.github/workflows/record.yml) records 5 minutes every few hours until 8 January 2027, to see whether the first results hold at other times. If the connection drops, it goes on from the last event it has. The recordings are kept with each run for 90 days. To compare them:

```bash
gh run download --pattern "recording-*" --dir recordings          # all recordings so far
npm run compare-hours recordings
```

## How it works

- `src/event.js` keeps two times per change: when it happened and when Wikimedia published it. Usernames, titles and comments are not kept.
- `src/windows.js` counts events in fixed windows. The watermark is the newest event time minus the delay; a window closes when the watermark reaches its end.
- `page/` draws the results. It runs the same code in `src/` as the tests and the report, in the browser.
- `src/replay.js` runs a recording through the windows and counts what was dropped and how long each window took.

## Limits

- Event times are whole seconds in the source, so differences under a second mean nothing.
- The wait leaves out the network time from Wikimedia to the reader.
- In live mode, a lost connection can repeat some events or skip some, and the page does not correct for it.
- Dropped events are counted within the recording. Changes that arrived after it ended are not seen.

The data is Wikimedia's public [recentchange stream](https://stream.wikimedia.org/?doc).
