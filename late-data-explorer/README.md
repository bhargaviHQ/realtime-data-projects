# Late data explorer

How long should a streaming count wait for late events, and what does each extra second buy?

A pipeline that counts events per window has to decide when a window is finished. Decide early and late events are dropped, so the count is wrong. Wait longer and the count is right but old. This project measures that trade on real Wikipedia edits.

Status: the engine and first results are done. A page with sliders is next; see the [roadmap](ROADMAP.md).

## First results

From a 5-minute sample of 13,108 changes, counted in 10-second windows:

- With no waiting, 7.42% of events are dropped and all 30 windows are wrong.
- Waiting 5 seconds drops only 0.50% of events, but 24 of 30 windows are still wrong. A small share of lost events is spread over most windows.
- Only the 60-second delay gave no wrong windows, and then results come a minute after the window ends.

The full table is in [results/sample.md](results/sample.md). This is one short recording, so the numbers will differ at other hours.

## Run it

Needs Node 22 or newer, and nothing to install.

```bash
npm test                                                          # tests
npm run report                                                    # results from the sample
npm run record -- --seconds 60 --out recordings/today.csv         # record the live stream
```

## How it works

- `src/event.js` keeps two times per change: when it happened and when Wikimedia published it. Usernames, titles and comments are not kept.
- `src/windows.js` counts events in fixed windows. The watermark is the newest event time minus the delay; a window closes when the watermark reaches its end.
- `src/replay.js` runs a recording through the windows and counts what was dropped and how long each window took.

## Limits

- Event times are whole seconds in the source, so differences under a second mean nothing.
- The wait leaves out the network time from Wikimedia to the reader.
- Dropped events are counted within the recording. Changes that arrived after it ended are not seen.

The data is Wikimedia's public [recentchange stream](https://stream.wikimedia.org/?doc).
