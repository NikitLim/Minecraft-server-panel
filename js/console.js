const summary = document.getElementById("summary");
const output = document.getElementById("logLines");
const follow = document.getElementById("followLog");
const terminal = document.getElementById("terminal");
const state = document.getElementById("logState");
const access = document.getElementById("access");

/** Выделяем время, уровень журнала и известные игровые события. */
function parseEvent(line) {
  const text = line.replace(/§[0-9a-fklmnor]/gi, "");
  const match = text.match(/^\[(\d\d:\d\d:\d\d)\]\s*\[([^\]]+)\]:?\s*(.*)$/);
  if (!match) return ["—", "Система", text, "system"];
  const [, time, source, body] = match;
  if (/\/(ERROR|FATAL)$/.test(source)) return [time, "Ошибка", body, "error"];
  if (source.endsWith("/WARN")) return [time, "Внимание", body, "warn"];
  const join = body.match(/^(\S+) joined the game$/);
  if (join) return [time, "Вход", join[1] + " присоединился к игре", "join"];
  const left = body.match(/^(\S+) left the game$/);
  if (left) return [time, "Выход", left[1] + " вышел из игры", "exit"];
  if (/^<[^>]+>/.test(body))
    return [time, "Чат", body.replace(/^<([^>]+)>/, "$1:"), "chat"];
  return [time, "Система", body, "system"];
}

/** Показываем новые события сверху. Автопрокрутка возвращает к свежей строке. */
function appendEvent([time, type, message, kind]) {
  const row = element("div", "event " + kind);
  const tag = element("span", "tag");
  tag.append(element("span", "", type));
  row.append(element("time", "", time), tag, element("p", "", message));
  output.prepend(row);
  if (output.childElementCount > 500) output.lastElementChild.remove();
}

/** На главной странице показываем только уже разрешённые записи журнала. */
function previewLog() {
  const rows = Array.from(output.children).slice(0, 5);
  summary.replaceChildren(...rows.map((row) => row.cloneNode(true)));
  if (!rows.length)
    summary.append(
      element(
        "p",
        "empty",
        state.dataset.state === "ready"
          ? "Пока нет событий"
          : state.textContent,
      ),
    );
  if (follow.checked) output.scrollTop = 0;
}

document.getElementById("clearLog").addEventListener("click", () => {
  output.replaceChildren();
  previewLog();
});
follow.addEventListener("change", () => {
  if (follow.checked) output.scrollTop = 0;
});

/** Показываем журнал сервера только после проверки доступа. */
function setupConsole() {
  const unlock = document.getElementById("unlockConsole");
  const keyInput = document.getElementById("consoleKey");
  const error = document.getElementById("unlockError");
  let key = "";
  let signedIn = false;
  const remember = document.getElementById("rememberConsole");
  let cursor = 0;
  let timer;
  let refreshing = false;
  let session = 0;
  let stream = "";

  /** При выходе забываем ключ и игнорируем запоздавшие ответы старой сессии. */
  function lock() {
    session++;
    refreshing = false;
    clearTimeout(timer);
    signedIn = false;
    key = "";
    keyInput.value = "";
    stream = "";
    error.textContent = "";
    cursor = 0;
    output.replaceChildren();
    terminal.hidden = true;
    access.hidden = false;
    const notice = element("div", "empty");
    const link = element("a", "", "Войти по ключу");
    link.href = "#console";
    notice.append(
      element("i", "icon i-lock"),
      "Журнал доступен после входа",
      link,
    );
    summary.replaceChildren(notice);
    unlock.querySelector("button").disabled = false;
  }

  /** Читаем журнал и управляем локальной сессией просмотра. */
  async function request(path, method = "GET") {
    const headers = {};
    if (key) headers.Authorization = "Bearer " + key;
    const options = {
      method,
      headers,
      signal: AbortSignal.timeout(5000),
    };
    if (method === "POST") {
      headers["Content-Type"] = "application/json";
    }
    const response = await fetch("/api/console/" + path, options);
    const data = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(data.error), { status: response.status });
    return data;
  }

  /** Запрашиваем журнал для обзора и консоли. Без входа API логов не вызывается. */
  async function refresh() {
    clearTimeout(timer);
    if (!signedIn || refreshing || location.hash === "#players") return;
    refreshing = true;
    const current = session;
    try {
      const data = await request(
        "logs?after=" + cursor + "&stream=" + encodeURIComponent(stream),
      );
      if (current !== session) return;
      access.hidden = true;
      terminal.hidden = false;
      if (stream !== data.stream) {
        output.replaceChildren();
        stream = data.stream;
        cursor = 0;
      }
      state.dataset.state = data.state;
      state.textContent = {
        ready: "Журнал подключён",
        connecting: "Подключение…",
        error: "Журнал недоступен",
      }[data.state];
      const previousHeight = output.scrollHeight;
      const previousTop = output.scrollTop;
      for (const entry of data.lines) {
        if (entry.id <= cursor) continue;
        appendEvent(parseEvent(entry.text));
        cursor = entry.id;
      }
      if (!follow.checked && previousHeight && data.lines.length) {
        output.scrollTop = previousTop + output.scrollHeight - previousHeight;
      }
      previewLog();
    } catch (e) {
      if (current !== session) return;
      if (!access.hidden || e.status === 401 || e.status === 503) {
        lock();
        error.textContent = e.status ? e.message : "Нет связи с панелью";
        return;
      }
      state.dataset.state = "error";
      state.textContent = "Нет связи с панелью";
    } finally {
      if (current === session) refreshing = false;
    }
    timer = setTimeout(refresh, 2000);
  }

  /** При повторном открытии сервер проверяет cookie без передачи ключа. */
  async function restore() {
    if (location.hash === "#players") return;
    if (signedIn) return refresh();
    const current = session;
    try {
      const data = await request("session");
      if (current !== session || !data.active) return;
      signedIn = true;
      refresh();
    } catch {
      // Если панель недоступна, форма ручного входа остаётся на экране.
    }
  }

  unlock.addEventListener("submit", async (event) => {
    event.preventDefault();
    key = keyInput.value.trim();
    if (!key) return;
    session++;
    keyInput.value = "";
    error.textContent = "Проверяем ключ…";
    unlock.querySelector("button").disabled = true;
    try {
      if (remember.checked) {
        await request("session", "POST");
        key = "";
      }
      signedIn = true;
      refresh();
    } catch (e) {
      lock();
      error.textContent = e.status
        ? e.message
        : "Не удалось подключиться к панели";
    }
  });

  document.getElementById("lockConsole").addEventListener("click", async () => {
    const remembered = !key;
    lock();
    if (!remembered) return;
    unlock.querySelector("button").disabled = true;
    try {
      await request("logout", "POST");
    } catch {
      error.textContent =
        "Сервер не подтвердил выход. Удали cookie панели в браузере.";
    } finally {
      unlock.querySelector("button").disabled = false;
    }
  });

  lock();
  restore();
  window.addEventListener("hashchange", restore);
}

/** В демоверсии журнал состоит только из вымышленных событий макета. */
function demoLog() {
  terminal.hidden = false;
  document.getElementById("lockConsole").hidden = true;
  document.getElementById("logInterval").textContent =
    "Демонстрационные события";
  state.dataset.state = "ready";
  state.textContent = "Журнал · Демо";
  const entries = [
    ["21:48:26", "Вход", "SkyPixel присоединился к игре", "join"],
    ["21:48:02", "Чат", "Luna: Встречаемся у портала?", "chat"],
    ["21:47:45", "Вход", "Luna присоединилась к игре", "join"],
    ["21:47:32", "Система", "Мир сохранён", "system"],
    ["21:47:18", "Выход", "Spruce вышел из игры", "exit"],
    ["21:47:06", "Вход", "FoxByte присоединился к игре", "join"],
    ["21:46:53", "Чат", "Oakley: Нашёл деревню у реки", "chat"],
    ["21:46:31", "Вход", "Oakley присоединился к игре", "join"],
    ["21:46:02", "Система", "Сервер запущен", "system"],
  ];

  for (const event of entries.reverse()) appendEvent(event);
  previewLog();
}
if (isLive) setupConsole();
else demoLog();
