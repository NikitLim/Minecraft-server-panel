# Только чтение. Выбираем JVM Minecraft в Docker по имени JAR.
set -eu
group=""
for pid in $(pgrep -x java); do
  grep -aqE 'minecraft_server[^/]*\.jar|/data/server\.jar' "/proc/$pid/cmdline" || continue
  path=$(sed -n 's/^0:://p' "/proc/$pid/cgroup")
  case "$path" in
    *docker*)
      [ -z "$group" ] || exit 1
      group="/sys/fs/cgroup$path"
      ;;
  esac
done
[ -n "$group" ] || exit 1
cores=$(nproc)
total=$(awk '/^MemTotal:/ {printf "%.0f", $2 * 1024}' /proc/meminfo)
limit=$(cat "$group/memory.max")
if [ "$limit" = max ] || [ "$limit" -gt "$total" ]; then limit=$total; fi
while [ -r "$group/cpu.stat" ]; do
  usage=$(awk '/^usage_usec / {print $2}' "$group/cpu.stat")
  uptime=$(cut -d' ' -f1 /proc/uptime)
  echo "$uptime $usage $cores $(cat "$group/memory.current") $limit"
  sleep 5
done
