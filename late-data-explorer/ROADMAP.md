# Roadmap

Question: how long should a streaming count wait for late events, and what does each extra second of waiting buy?

The answer comes from real Wikipedia edits. People should be able to see it by moving a slider on a page, not only by reading it.

## Why this stream

Wikimedia publishes every change to its wikis as server-sent events, with no account needed. The server allows requests from any site, so a static page can read it directly. Each event has the time of the change and the time it was published, which is what late data needs.

## Stage 1: engine and first numbers

- [x] Check that a browser page may read the stream
- [x] Parse events, without usernames, titles or comments
- [x] Recorder, and a 5-minute sample
- [x] Fixed windows with a watermark
- [x] Replay a recording and report dropped events and waiting time

## Stage 2: the page

- [x] Replay the sample in the browser, with sliders for the window size and the delay
- [x] Draw each event by arrival time and how late it was, with the wait as a line
- [x] Show dropped events and wrong windows as the sliders move
- [x] Switch from the sample to the live stream
- [x] Publish it, and check it at phone size in CI
- [ ] Try it on a real phone

## Stage 3: the parts that go wrong

- [x] Allowed lateness: correct a window after it has closed, and count the corrections
- [ ] One watermark per source partition, and what happens when a partition goes quiet
- [x] An event with a time in the future, which moves the watermark and makes everything after it late, and a guard against it
- [x] Compare the window results with Flink on the same recording: [all 1,300 windows match](results/flink.md)

## Stage 4: findings

- [x] Record 5 minutes every few hours for a week, on a schedule, and a script that compares the recordings
- [ ] Does the best wait change during the day or at the weekend?
- [ ] Which kinds of change are late, and why
- [ ] Publish the recordings as a dataset, and write up the findings
