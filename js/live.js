/** На обзоре показываем живые показатели без кнопок демо-режима. */
function startMonitoring() {
  const note = document.querySelector(".demo-note");
  const version = document.querySelector(".main_panel_text p");
  const latency = document.querySelector('[data-metric="tps"]');
  const limits = { players: 1, cpu: 100, ram: 1, responseMs: 250 };
  const monitor = createCharts(limits);
  let lastStatus;
  serverInfo.players = [];

  document.querySelectorAll(".main_div h2.header_main").forEach((title) => {
    title.textContent = title.textContent.replace(" · Демо", "");
  });
  document.querySelector(".header_admin").textContent = "Мониторинг";
  document.querySelector(".main_panel_text h2").textContent = "Minecraft Java";
  document.querySelector(".main_panel_buttons").hidden = true;
  document.querySelector('[data-page="backups"] p').textContent =
    "Резервные копии недоступны в режиме мониторинга.";
  const settings = document.querySelector('[data-page="settings"] p');
  settings.textContent =
    "Панель работает только в режиме мониторинга. Ключ открывает доступ к журналу.  ";
  const demo = document.createElement("a");
  demo.href = "/demo";
  demo.textContent = "Открыть демо";
  settings.append(demo);
  latency.dataset.metric = "responseMs";
  latency.querySelector("p").textContent = "Ответ";
  latency
    .querySelector("svg")
    .setAttribute("aria-label", "Время ответа в миллисекундах");
  version.textContent = "Запрашиваем версию…";
  serverStatus.textContent = "Подключение…";
  serverStatus.className = "restarting";
  note.textContent = "Ожидаем первый ответ Minecraft…";
  results.textContent = "Загружаем игроков…";

  /** Отсутствующий замер обозначаем прочерком, чтобы отличить его от нуля. */
  function updateCard(value, bar, amount, max, label) {
    value.textContent = amount == null ? "—" : label;
    bar.style.width =
      amount == null || !max ? "0%" : Math.min(100, (amount / max) * 100) + "%";
  }

  /** Применяем один ответ целиком, чтобы карточки и графики совпадали. */
  function display(data) {
    const status = data ? "Online" : "Нет связи";
    serverStatus.textContent = status;
    serverStatus.className = data
      ? "main_panel_text_status-active"
      : "main_panel_text_status-inactive";
    if (lastStatus !== status) {
      logStatus(status);
      lastStatus = status;
    }
    version.textContent = data ? "Версия " + data.version : "Сервер не ответил";
    const {
      players = [],
      online = null,
      maxPlayers = null,
      ram = null,
      maxRam = null,
      cpu = null,
      responseMs = null,
    } = data ?? {};
    serverInfo.players = players;
    serverInfo.online = online;
    renderPlayers();
    limits.players = maxPlayers || Math.max(1, online);
    limits.ram = maxRam || 1;
    limits.responseMs = Math.max(limits.responseMs, responseMs);
    updateCard(
      playerCount,
      playerProgressBar,
      online,
      maxPlayers,
      `${online} / ${maxPlayers ?? "—"}`,
    );
    updateCard(cpuUsage, cpuProgressBar, cpu, 100, `${cpu}%`);
    updateCard(ramUsage, ramProgressBar, ram, maxRam, `${ram} / ${maxRam} ГиБ`);
    updateCard(
      tpsValue,
      tpsProgressBar,
      responseMs,
      limits.responseMs,
      `${responseMs} мс`,
    );
    monitor.record({ players: online, ram, cpu, responseMs });
    const time = new Date().toLocaleTimeString("ru-RU");
    note.textContent = data
      ? `Обновлено в ${time} · Интервал 5 с · CPU и RAM контейнера относительно ресурсов хоста. Ответ включает установку соединения.`
      : "Не удалось получить статус. Повторяем запрос каждые 5 секунд.";
    if (data && cpu == null) note.textContent += " Ожидаем данные по SSH.";
  }

  /** Не запускаем второй запрос, пока первый ещё выполняется. */
  async function poll() {
    let data = null;
    try {
      const response = await fetch("/api/status", {
        signal: AbortSignal.timeout(6000),
      });
      if (response.ok) data = await response.json();
    } catch {
      // При потере сети панель продолжит опрашивать локальный API.
    }
    display(data);
    setTimeout(poll, 5000);
  }
  poll();
}
