import { createSessions } from "./sessions.mjs";
import { spawn } from "node:child_process";
import { randomUUID, timingSafeEqual } from "node:crypto";

import { createInterface } from "node:readline";

const tail =
  "exec tail --pid=$PPID -n 100 -F -- /opt/minecraft/data/logs/latest.log";

/** Через SSH запускаем только чтение журнала по фиксированному пути. */
function openLog(target) {
  return spawn(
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
      "test -r /opt/minecraft/data/logs/latest.log && echo MINEPANEL_READY && " +
        tail,
    ],
    { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
  );
}

/** Один поток журнала на все вкладки, последние 200 строк храним в памяти. */
function logReader(target) {
  let child,
    timer,
    lines = [],
    id = 0,
    stream = "",
    state = "connecting";
  /** При переподключении даём потоку новый идентификатор для сброса позиции чтения. */
  function open() {
    state = "connecting";
    lines = [];
    stream = randomUUID();
    const proc = openLog(target);
    child = proc;
    proc.stdin.end();
    proc.on("error", () => {
      state = "error";
    });
    proc.stderr.resume();
    createInterface({ input: proc.stdout }).on("line", (text) => {
      if (state === "connecting" && text === "MINEPANEL_READY") {
        state = "ready";
        return;
      }
      lines.push({ id: ++id, text: text.slice(0, 2048) });
      if (lines.length > 200) lines.shift();
    });
    proc.once("close", () => {
      if (child === proc) {
        child = null;
        state = "error";
      }
    });
  }
  process.once("exit", () => child?.kill());
  let retryAt = 0;
  return function read(after, previousStream) {
    if (!child && Date.now() >= retryAt) {
      open();
      retryAt = Date.now() + 10000;
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      child?.kill();
      retryAt = 0;
    }, 15000);
    return {
      state,
      stream,
      lines: lines.filter(
        (line) => previousStream !== stream || line.id > after,
      ),
    };
  };
}

/** Секрет сравниваем на сервере. Его нет в HTML, URL и журнале Minecraft. */
function authorized(req, key) {
  const expected = Buffer.from("Bearer " + key);
  const actual = Buffer.from(req.headers.authorization ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Ключ даёт доступ только к просмотру журнала. */
export function createConsole({ MC_SSH: target, CONSOLE_KEY: key }) {
  const sessions = createSessions(key);
  const logs = logReader(target);

  return function handle(req, res, path) {
    function reply(code, data) {
      res
        .writeHead(code, { "Content-Type": "application/json" })
        .end(JSON.stringify(data));
    }
    if (
      ![
        "/api/console/session",
        "/api/console/logout",
        "/api/console/logs",
      ].includes(path)
    )
      return reply(404, { error: "Маршрут не найден" });
    if (!target || target.startsWith("-") || !key || key.length < 20)
      return reply(503, { error: "Проверь настройки консоли в .env" });

    const login = path === "/api/console/session";
    const logout = path === "/api/console/logout";
    const sameOrigin =
      req.headers.origin === "http://" + req.headers.host &&
      req.headers["content-type"] === "application/json";
    if (login && req.method === "GET") {
      return reply(200, { active: sessions.valid(req) });
    }
    if ((login || logout) && req.method === "POST") {
      if (!sameOrigin) return reply(403, { error: "Запрос отклонён" });
      if (login && !authorized(req, key))
        return reply(401, { error: "Неверный ключ консоли" });
      try {
        sessions.update(req, res, login);
        return reply(200, { active: login });
      } catch {
        return reply(500, { error: "Не удалось обновить сессию консоли" });
      }
    }
    const allowed = req.headers.authorization
      ? authorized(req, key)
      : sessions.valid(req);
    if (!allowed)
      return reply(401, {
        error: req.headers.authorization
          ? "Неверный ключ консоли"
          : "Введи ключ для повторного входа",
      });

    if (path === "/api/console/logs" && req.method === "GET") {
      const params = new URL(req.url, "http://localhost").searchParams;
      const cursor = Number(params.get("after"));
      return reply(
        200,
        logs(Number.isSafeInteger(cursor) ? cursor : 0, params.get("stream")),
      );
    }
    return reply(405, { error: "Недоступный метод" });
  };
}
