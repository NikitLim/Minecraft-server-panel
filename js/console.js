/** Показываем журнал сервера только после проверки доступа. */
function setupConsole() {
  const panel = document.getElementById("consolePanel");
  const unlock = document.getElementById("unlockConsole");
  const keyInput = document.getElementById("consoleKey");
  const error = document.getElementById("unlockError");
  const terminal = document.getElementById("terminal");
  const state = document.getElementById("logState");
  const output = document.getElementById("logLines");
  const follow = document.getElementById("followLog");
  let key = "";
  let signedIn = false;
  const remember = document.getElementById("rememberConsole");
  let cursor = 0;
  let timer;
  let refreshing = false;
  let session = 0;
  let stream = "";
  panel.hidden = false;

  /** Строки журнала вставляем только как текст. */
  function append(text, type = "") {
    const row = document.createElement("div");
    row.className = type;
    row.textContent = text.replace(/§[0-9a-fklmnor]/gi, "");
    output.append(row);
    if (output.childElementCount > 500) output.firstElementChild.remove();
    if (follow.checked) output.scrollTop = output.scrollHeight;
  }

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
    unlock.hidden = false;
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

  /** Запрашиваем только новые строки, пока открыт раздел консоли. */
  async function refresh() {
    clearTimeout(timer);
    if (!signedIn || refreshing || location.hash !== "#console") return;
    refreshing = true;
    const current = session;
    try {
      const data = await request(
        "logs?after=" + cursor + "&stream=" + encodeURIComponent(stream),
      );
      if (current !== session) return;
      if (!unlock.hidden) {
        unlock.hidden = true;
        terminal.hidden = false;
        output.focus();
      }
      if (stream !== data.stream) {
        if (stream) output.replaceChildren();
        stream = data.stream;
        cursor = 0;
      }
      state.dataset.state = data.state;
      state.textContent = {
        ready: "Журнал подключён",
        connecting: "Подключение…",
        error: "Журнал недоступен",
      }[data.state];
      for (const line of data.lines) {
        if (line.id <= cursor) continue;
        cursor = line.id;
        const type = /\/(ERROR|FATAL)\]/.test(line.text)
          ? "error"
          : line.text.includes("/WARN]")
            ? "warn"
            : "";
        append(line.text, type);
      }
    } catch (e) {
      if (current !== session) return;
      if (!unlock.hidden || e.status === 401 || e.status === 503) {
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
    if (location.hash !== "#console") return;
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
  restore();
  document
    .getElementById("clearLog")
    .addEventListener("click", () => output.replaceChildren());
  follow.addEventListener("change", () => {
    if (follow.checked) output.scrollTop = output.scrollHeight;
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === "#console") restore();
    else clearTimeout(timer);
  });
}
if (document.documentElement.dataset.mode === "live") setupConsole();
else document.getElementById("panelEvents").open = true;
