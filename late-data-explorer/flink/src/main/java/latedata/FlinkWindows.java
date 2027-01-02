package latedata;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.apache.flink.api.common.eventtime.BoundedOutOfOrdernessWatermarks;
import org.apache.flink.api.common.eventtime.WatermarkGenerator;
import org.apache.flink.api.common.eventtime.WatermarkGeneratorSupplier;
import org.apache.flink.api.common.eventtime.WatermarkOutput;
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.api.common.typeinfo.Types;
import org.apache.flink.api.java.tuple.Tuple2;
import org.apache.flink.api.java.tuple.Tuple3;
import org.apache.flink.streaming.api.datastream.SingleOutputStreamOperator;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.flink.streaming.api.functions.windowing.ProcessAllWindowFunction;
import org.apache.flink.streaming.api.windowing.assigners.TumblingEventTimeWindows;
import org.apache.flink.streaming.api.windowing.windows.TimeWindow;
import org.apache.flink.util.CloseableIterator;
import org.apache.flink.util.Collector;
import org.apache.flink.util.OutputTag;

/**
 * Counts a recording in Flink's own event time windows, once per setting, and writes what each window
 * counted and dropped.
 *
 * <p>Flink normally moves the watermark on a timer. A replay runs much faster than the recording, so a
 * timer would hardly fire. Each event therefore carries a flag that says whether the watermark moves
 * after it: after every event, or where 200 ms passed in the recording. The watermark itself comes from
 * Flink's BoundedOutOfOrdernessWatermarks.
 */
public class FlinkWindows {
  private static final long TIMER_MS = 200; // Flink's default pipeline.auto-watermark-interval
  private static final int AT_ONCE = 3; // settings run side by side
  private static final int[] SIZES_S = {5, 10, 30};
  private static final int[] DELAYS_S = {0, 1, 2, 5, 10, 20, 30, 60};
  private static final int[] CORRECTED_DELAYS_S = {0, 2, 5};
  private static final int[] ALLOWED_S = {5, 10, 30, 60};
  private static final long FUTURE_MS = 3_600_000; // one event an hour ahead, as in src/future.js
  private static final int[] FUTURE_DELAYS_S = {0, 5, 60};
  private static final int[] IDLE_S = {5, 10, 30};
  private static final OutputTag<Tuple2<Long, Boolean>> LATE =
      new OutputTag<>("late", Types.TUPLE(Types.LONG, Types.BOOLEAN)) {};

  public static void main(String[] args) throws Exception {
    List<String> lines = Files.readAllLines(Path.of(args[0]));
    List<String> out = new ArrayList<>();
    out.add("watermark,window_s,wait_s,allowed_s,start_ms,counted,dropped,results");
    ExecutorService pool = Executors.newFixedThreadPool(AT_ONCE);
    try {
      List<Future<List<String>>> runs = new ArrayList<>();
      for (String mode : List.of("event", "timer")) {
        List<Tuple2<Long, Boolean>> events = read(lines.subList(1, lines.size()), mode.equals("event"));
        for (int size : SIZES_S) {
          for (int delay : DELAYS_S) {
            runs.add(pool.submit(() -> rows(mode, events, size, delay, 0, moveWhenTold(delay))));
          }
        }
      }
      List<Tuple2<Long, Boolean>> events = read(lines.subList(1, lines.size()), true);
      for (int delay : CORRECTED_DELAYS_S) {
        for (int allowed : ALLOWED_S) {
          runs.add(pool.submit(() -> rows("event", events, 10, delay, allowed, moveWhenTold(delay))));
        }
      }
      List<Tuple2<Long, Boolean>> future = new ArrayList<>(events);
      int middle = (lines.size() - 1) / 2;
      long published = published(lines.get(1 + middle));
      future.add(middle, Tuple2.of(published / 1000 * 1000 + FUTURE_MS, true));
      for (int delay : FUTURE_DELAYS_S) {
        runs.add(pool.submit(() -> rows("future", future, 10, delay, 0, moveWhenTold(delay))));
      }
      HeldBack held = new HeldBack(lines.subList(1, lines.size()));
      runs.add(pool.submit(() -> rows("held", held.events, 10, 5, 0, moveWhenTold(5))));
      runs.add(pool.submit(() -> rows("held-sources", held.events, 10, 5, 0, held.perSource(5, null))));
      for (int idle : IDLE_S) {
        for (int allowed : new int[] {0, 60}) {
          runs.add(pool.submit(() ->
              rows("held-sources-" + idle, held.events, 10, 5, allowed, held.perSource(5, idle * 1000L))));
        }
      }
      for (Future<List<String>> run : runs) out.addAll(run.get());
    } finally {
      pool.shutdownNow();
    }
    Files.writeString(Path.of(args[1]), String.join("\n", out) + "\n");
    System.out.println(out.size() - 1 + " windows written to " + Path.of(args[1]).getFileName());
  }

  /** Event time, and whether the watermark moves between this event and the next. */
  private static List<Tuple2<Long, Boolean>> read(List<String> lines, boolean everyEvent) {
    List<Tuple2<Long, Boolean>> events = new ArrayList<>();
    for (int i = 0; i < lines.size(); i++) {
      long published = published(lines.get(i));
      long next = i + 1 < lines.size() ? published(lines.get(i + 1)) : published;
      boolean moves = everyEvent || next / TIMER_MS > published / TIMER_MS;
      events.add(Tuple2.of(Long.parseLong(lines.get(i).split(",")[0]), moves));
    }
    return events;
  }

  private static long published(String line) {
    return Long.parseLong(line.split(",")[1]);
  }

  private static WatermarkGeneratorSupplier<Tuple2<Long, Boolean>> moveWhenTold(int delayS) {
    return context -> new MoveWhenTold(delayS);
  }

  private static List<String> rows(
      String mode, List<Tuple2<Long, Boolean>> events, int size, int delay, int allowed,
      WatermarkGeneratorSupplier<Tuple2<Long, Boolean>> watermarks) throws Exception {
    List<String> rows = new ArrayList<>();
    run(events, size, allowed, watermarks).forEach((start, n) -> rows.add(String.join(",",
        mode, "" + size, "" + delay, "" + allowed, "" + start, "" + n[0], "" + n[1], "" + n[2])));
    return rows;
  }

  /** Window start to {counted in the end, dropped, results given}. */
  private static TreeMap<Long, long[]> run(
      List<Tuple2<Long, Boolean>> events, int sizeS, int allowedS,
      WatermarkGeneratorSupplier<Tuple2<Long, Boolean>> watermarks) throws Exception {
    StreamExecutionEnvironment env = StreamExecutionEnvironment.createLocalEnvironment(1);
    SingleOutputStreamOperator<Tuple3<Long, Long, Boolean>> counts =
        env.fromData(events, Types.TUPLE(Types.LONG, Types.BOOLEAN))
            .assignTimestampsAndWatermarks(
                WatermarkStrategy.forGenerator(watermarks)
                    .withTimestampAssigner((event, before) -> event.f0))
            .windowAll(TumblingEventTimeWindows.of(Duration.ofSeconds(sizeS)))
            .allowedLateness(Duration.ofSeconds(allowedS))
            .sideOutputLateData(LATE)
            .process(new Count());
    long sizeMs = sizeS * 1000L;
    var late = counts.getSideOutput(LATE)
        .map(e -> Tuple3.of(e.f0 - e.f0 % sizeMs, 1L, true))
        .returns(Types.TUPLE(Types.LONG, Types.LONG, Types.BOOLEAN));

    TreeMap<Long, long[]> windows = new TreeMap<>();
    try (CloseableIterator<Tuple3<Long, Long, Boolean>> rows = counts.union(late).executeAndCollect()) {
      rows.forEachRemaining(r -> {
        long[] n = windows.computeIfAbsent(r.f0, s -> new long[3]);
        if (r.f2) {
          n[1] += r.f1;
        } else {
          n[0] = Math.max(n[0], r.f1); // every result counts the whole window again
          n[2]++;
        }
      });
    }
    return windows;
  }

  private static class Count
      extends ProcessAllWindowFunction<Tuple2<Long, Boolean>, Tuple3<Long, Long, Boolean>, TimeWindow> {
    @Override
    public void process(Context context, Iterable<Tuple2<Long, Boolean>> events,
        Collector<Tuple3<Long, Long, Boolean>> out) {
      long n = 0;
      for (var ignored : events) n++;
      out.collect(Tuple3.of(context.window().getStart(), n, false));
    }
  }

  private static class MoveWhenTold implements WatermarkGenerator<Tuple2<Long, Boolean>> {
    private final BoundedOutOfOrdernessWatermarks<Tuple2<Long, Boolean>> flink;

    MoveWhenTold(int delayS) {
      flink = new BoundedOutOfOrdernessWatermarks<>(Duration.ofSeconds(delayS));
    }

    @Override
    public void onEvent(Tuple2<Long, Boolean> event, long eventMs, WatermarkOutput output) {
      flink.onEvent(event, eventMs, output);
      if (event.f1) flink.onPeriodicEmit(output);
    }

    @Override
    public void onPeriodicEmit(WatermarkOutput output) {} // the real timer is not used, see above
  }
}
