import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const command = readFileSync(
  new URL("./metrics.sh", import.meta.url),
  "utf8",
).replaceAll("\r", "");
const gib = 1024 ** 3;

/** CPU измеряем по приросту процессорного времени между двумя замерами. */
export function parseStats(line, previous) {
  const [seconds, usage, cores, bytes, limit] = line
    .trim()
    .split(/\s+/)
    .map(Number);
  if (
    ![seconds, usage, cores, bytes, limit].every(Number.isFinite) ||
    cores <= 0 ||
    limit <= 0
  )
    return null;
  const elapsed = seconds - previous?.seconds;
  const cpu =
    elapsed > 0
      ? ((usage - previous.usage) / (elapsed * 1e6 * cores)) * 100
      : null;
  return {
    seconds,
    usage,
    metrics: {
      cpu:
        cpu === null
          ? null
          : Math.min(100, Math.max(0, Number(cpu.toFixed(1)))),
      ram: Number((bytes / gib).toFixed(2)),
      maxRam: Number((limit / gib).toFixed(2)),
    },
  };
}

/** Все вкладки используют одно SSH-соединение. Закрываем его после ухода с панели. */
export function createMonitor(target) {
  let ssh,
    idle,
    latest,
    received = 0,
    retryAt = 0;
  process.once("exit", () => ssh?.kill());

  /** Запускает скрипт чтения счётчиков на хосте и разбирает его вывод по строкам. */
  function connect() {
    retryAt = Date.now() + 30000;
    const child = spawn(
      "ssh",
      [
        "-T",
        "-o",
        "BatchMode=yes",
        "-o",
        "StrictHostKeyChecking=yes",
        "-o",
        "ConnectTimeout=5",
        "-o",
        "ServerAliveInterval=10",
        "-o",
        "ServerAliveCountMax=2",
        target,
        "sh -s",
      ],
      { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] },
    );
    ssh = child;
    child.on("error", () => {
      console.warn("Не удалось запустить SSH для чтения метрик.");
    });
    child.stdin.on("error", () => child.kill());
    child.once("close", () => {
      if (ssh === child) {
        ssh = null;
        latest = null;
      }
    });
    createInterface({ input: child.stdout }).on("line", (line) => {
      latest = parseStats(line, latest);
      received = Date.now();
    });
    child.stdin.end(command);
  }
  /** Возвращает только свежие показатели и продлевает соединение на 20 секунд. */
  return function readMetrics() {
    if (!target || target.startsWith("-")) return null;
    if (!ssh && Date.now() >= retryAt) connect();
    clearTimeout(idle);
    idle = setTimeout(() => {
      ssh?.kill();
      retryAt = 0;
    }, 20000);
    return Date.now() - received < 15000 ? latest?.metrics : null;
  };
}
