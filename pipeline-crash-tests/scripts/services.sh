#!/bin/bash
# Start or stop a private Kafka and Postgres for the tests, apart from any you already run.
#   scripts/services.sh start | stop
# Their data is in .services/. KAFKA_HOME is an unpacked Kafka 4 download.
set -euo pipefail
cd "$(dirname "$0")/.."
KAFKA_HOME="${KAFKA_HOME:-$HOME/.cache/realtime-data-projects/kafka}"
DATA="$PWD/.services"
PG_PORT=55432
KAFKA_PORT=19092

start() {
  mkdir -p "$DATA"
  if [ ! -d "$DATA/postgres" ]; then
    initdb -D "$DATA/postgres" -U crashtests --auth=trust --no-locale -E UTF8 > "$DATA/initdb.log"
  fi
  # no unix socket: its path may be too long here
  pg_ctl -D "$DATA/postgres" -w -l "$DATA/postgres.log" \
    -o "-p $PG_PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" start > /dev/null
  if [ ! -d "$DATA/kafka" ]; then
    cat > "$DATA/kafka.properties" <<EOF
process.roles=broker,controller
node.id=1
controller.quorum.voters=1@127.0.0.1:$((KAFKA_PORT + 1))
listeners=PLAINTEXT://127.0.0.1:$KAFKA_PORT,CONTROLLER://127.0.0.1:$((KAFKA_PORT + 1))
controller.listener.names=CONTROLLER
log.dirs=$DATA/kafka
offsets.topic.num.partitions=1
offsets.topic.replication.factor=1
transaction.state.log.num.partitions=1
transaction.state.log.replication.factor=1
transaction.state.log.min.isr=1
EOF
    "$KAFKA_HOME/bin/kafka-storage.sh" format -t "$("$KAFKA_HOME/bin/kafka-storage.sh" random-uuid)" \
      -c "$DATA/kafka.properties" > "$DATA/format.log"
  fi
  LOG_DIR="$DATA/logs" KAFKA_HEAP_OPTS="-Xmx384m -Xms128m" \
    nohup "$KAFKA_HOME/bin/kafka-server-start.sh" "$DATA/kafka.properties" > "$DATA/kafka.log" 2>&1 &
  echo $! > "$DATA/kafka.pid"
  for _ in $(seq 60); do
    grep -q "Kafka Server started" "$DATA/kafka.log" && { echo "Kafka on $KAFKA_PORT, Postgres on $PG_PORT"; return; }
    sleep 0.5
  done
  echo "Kafka did not start; see $DATA/kafka.log" >&2
  exit 1
}

stop() {
  if [ -f "$DATA/kafka.pid" ]; then
    kill "$(cat "$DATA/kafka.pid")" 2> /dev/null || true
    rm "$DATA/kafka.pid"
  fi
  pg_ctl -D "$DATA/postgres" -m fast -w stop > /dev/null 2>&1 || true
  echo "stopped"
}

case "${1:-}" in
  start | stop) "$1" ;;
  *) echo "usage: $0 start|stop" >&2; exit 2 ;;
esac
