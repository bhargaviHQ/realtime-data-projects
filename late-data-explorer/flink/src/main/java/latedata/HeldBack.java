package latedata;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.apache.flink.api.common.eventtime.BoundedOutOfOrdernessWatermarks;
import org.apache.flink.api.common.eventtime.WatermarkGenerator;
import org.apache.flink.api.common.eventtime.WatermarkGeneratorSupplier;
import org.apache.flink.api.common.eventtime.WatermarkOutput;
import org.apache.flink.api.common.eventtime.WatermarkOutputMultiplexer;
import org.apache.flink.api.java.tuple.Tuple2;

/**
 * The recording split into four sources, with Wikidata's events held back for a minute and then
 * delivered together, as holdBack in src/sources.js does.
 */
class HeldBack {
  private static final List<String> SOURCES = List.of("commonswiki", "wikidatawiki", "enwiki", "other");
  private static final int HELD = 1;
  private static final long HELD_MS = 60_000;

  final List<Tuple2<Long, Boolean>> events = new ArrayList<>();
  private final int[] source;
  private final long[] published;

  HeldBack(List<String> lines) {
    List<String[]> held = new ArrayList<>();
    List<String[]> all = new ArrayList<>();
    long from = Long.parseLong(lines.get(lines.size() / 2).split(",")[1]);
    long until = from + HELD_MS;
    boolean delivered = false;
    for (String line : lines) {
      String[] event = line.split(",");
      long at = Long.parseLong(event[1]);
      if (sourceOf(event) == HELD && at >= from && at < until) {
        event[1] = "" + until;
        held.add(event);
        continue;
      }
      if (!delivered && at >= until) {
        all.add(null); // the held events go here, once all of them are known
        delivered = true;
      }
      all.add(event);
    }
    int at = delivered ? all.indexOf(null) : all.size();
    if (delivered) all.remove(at);
    all.addAll(at, held);

    source = all.stream().mapToInt(HeldBack::sourceOf).toArray();
    published = all.stream().mapToLong(e -> Long.parseLong(e[1])).toArray();
    for (String[] event : all) events.add(Tuple2.of(Long.parseLong(event[0]), true));
  }

  private static int sourceOf(String[] event) {
    int index = SOURCES.indexOf(event[3]);
    return index < 0 ? SOURCES.size() - 1 : index;
  }

  /**
   * One watermark per source, combined by the class Flink uses for the partitions of a topic. Sources
   * quiet for more than idleMs are marked idle; null never does that.
   */
  WatermarkGeneratorSupplier<Tuple2<Long, Boolean>> perSource(int delayS, Long idleMs) {
    return generator(source, published, delayS, idleMs); // arrays only, as Flink has to serialize them
  }

  private static WatermarkGeneratorSupplier<Tuple2<Long, Boolean>> generator(
      int[] source, long[] published, int delayS, Long idleMs) {
    return context -> new PerSource(source, published, delayS, idleMs);
  }

  private static class PerSource implements WatermarkGenerator<Tuple2<Long, Boolean>> {
    private final int[] source;
    private final long[] published;
    private final Long idleMs;
    private final long[] seen = new long[SOURCES.size()];
    private final List<BoundedOutOfOrdernessWatermarks<Tuple2<Long, Boolean>>> watermarks = new ArrayList<>();
    private WatermarkOutputMultiplexer multiplexer;
    private int i = 0; // events arrive in the order of the list, as the job has one task

    PerSource(int[] source, long[] published, int delayS, Long idleMs) {
      this.source = source;
      this.published = published;
      this.idleMs = idleMs;
      for (String name : SOURCES) watermarks.add(new BoundedOutOfOrdernessWatermarks<>(Duration.ofSeconds(delayS)));
    }

    @Override
    public void onEvent(Tuple2<Long, Boolean> event, long eventMs, WatermarkOutput output) {
      if (multiplexer == null) {
        multiplexer = new WatermarkOutputMultiplexer(output);
        for (int s = 0; s < seen.length; s++) {
          multiplexer.registerNewOutput("" + s, watermark -> {});
          seen[s] = published[0];
        }
      }
      int s = source[i];
      seen[s] = published[i];
      watermarks.get(s).onEvent(event, eventMs, output);
      watermarks.get(s).onPeriodicEmit(multiplexer.getDeferredOutput("" + s));
      multiplexer.onPeriodicEmit();
      i++;
      if (idleMs == null || i == published.length) return;
      for (int other = 0; other < seen.length; other++) {
        if (published[i] - seen[other] > idleMs) multiplexer.getDeferredOutput("" + other).markIdle();
      }
      multiplexer.onPeriodicEmit();
    }

    @Override
    public void onPeriodicEmit(WatermarkOutput output) {}
  }
}
