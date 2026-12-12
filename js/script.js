const demoMetrics = { cpu: 24, ram: 2, tps: 20 };
const emptyMetrics = { cpu: 0, ram: 0, tps: 0 };
const demoPlayers = [
  "Alex",
  "Steve",
  "Birch",
  "Pixel",
  "Redstone",
  "Moss",
  "Quartz",
  "Raven",
  "Lime",
  "Ember",
  "Oak",
  "Nova",
  "Cloud",
  "Bee",
  "Fox",
  "Sky",
  "Echo",
  "Pine",
  "Rain",
  "Ruby",
];
const serverInfo = {
  status: "Online",
  players: demoPlayers.slice(0, 12),
  maxPlayers: demoPlayers.length,
  maxRam: 8,
  ...demoMetrics,
};

const stopButton = document.getElementById("stopButton");
const startButton = document.getElementById("startButton");
const playerCount = document.getElementById("playerCount");
const cpuUsage = document.getElementById("cpuUsage");
const ramUsage = document.getElementById("ramUsage");
const tpsValue = document.getElementById("tpsValue");
const serverStatus = document.getElementById("serverStatus");
const playerProgressBar = document.getElementById("playerProgressBar");
const cpuProgressBar = document.getElementById("cpuProgressBar");
const ramProgressBar = document.getElementById("ramProgressBar");
const tpsProgressBar = document.getElementById("tpsProgressBar");
const restartButton = document.getElementById("restartButton");

const search = document.getElementById("search");
const playerList = document.getElementById("playerList");
const results = document.getElementById("results");
const events = document.getElementById("events");
const confirmActions = document.getElementById("confirmActions");

const isLive = document.documentElement.dataset.mode === "live";
const charts = isLive
  ? null
  : createCharts({
      players: serverInfo.maxPlayers,
      cpu: 100,
      ram: serverInfo.maxRam,
      tps: 20,
    });

/** Фильтрует ники без учёта регистра и обновляет список и число совпадений. */
function renderPlayers() {
  const query = search.value.trim().toLowerCase();
  const matches = serverInfo.players.filter((name) =>
    name.toLowerCase().includes(query),
  );
  results.textContent = serverInfo.players.length
    ? `Найдено: ${matches.length} из ${serverInfo.players.length}`
    : "Сейчас на сервере нет игроков";
  if (isLive) {
    const total = serverInfo.online;
    if (total == null) results.textContent = "Нет данных об онлайне";
    else if (total > serverInfo.players.length) {
      results.textContent = `Онлайн: ${total}. Сервер передал ников: ${serverInfo.players.length}. Найдено: ${matches.length}`;
    }
  }
  playerList.replaceChildren(
    ...matches.map((name) => {
      const item = document.createElement("li");
      item.textContent = name;
      return item;
    }),
  );
}

/**
 * Добавляет статус и время в начало журнала, чтобы свежие события были
 * сверху.
 */
function logStatus(status = serverInfo.status) {
  const entry = document.createElement("li");
  entry.textContent = `${new Date().toLocaleTimeString("ru-RU")}  ${status}`;
  events.prepend(entry);
}

search.addEventListener("input", renderPlayers);

/**
 * Обновляет панель при загрузке и смене статуса. Каждый вызов добавляет
 * запись в журнал.
 */
function renderServer() {
  renderPlayers();
  logStatus();
  const online = serverInfo.status === "Online";
  const offline = serverInfo.status === "Offline";

  serverStatus.textContent = serverInfo.status;
  serverStatus.classList.toggle("main_panel_text_status-active", online);
  serverStatus.classList.toggle("main_panel_text_status-inactive", offline);
  serverStatus.classList.toggle("restarting", !online && !offline);
  startButton.disabled = !offline;
  stopButton.disabled = !online;
  restartButton.disabled = !online;

  renderMetrics();
}

/** Обновляет числа и шкалы в карточках и передаёт тот же замер графикам. */
function renderMetrics() {
  playerCount.textContent = `${serverInfo.players.length} / ${serverInfo.maxPlayers}`;
  cpuUsage.textContent = `${serverInfo.cpu}%`;
  ramUsage.textContent = `${serverInfo.ram} GB / ${serverInfo.maxRam} GB`;
  tpsValue.textContent = serverInfo.tps.toFixed(1);

  playerProgressBar.style.width = `${(serverInfo.players.length / serverInfo.maxPlayers) * 100}%`;
  cpuProgressBar.style.width = `${serverInfo.cpu}%`;
  ramProgressBar.style.width = `${(serverInfo.ram / serverInfo.maxRam) * 100}%`;
  tpsProgressBar.style.width = `${(serverInfo.tps / 20) * 100}%`;
  charts.record(serverInfo);
}

/**
 * Меняет значение на случайную величину от −step до step и ограничивает
 * результат диапазоном от min до max.
 */
function vary(value, step, min, max) {
  const delta = Math.round((Math.random() * 2 - 1) * step);
  return Math.max(min, Math.min(max, value + delta));
}

/**
 * Моделирует следующий замер. В демо при загрузке CPU выше 60 % снижается
 * TPS.
 */
function simulateMetrics({ cpu, ram }) {
  const load = vary(cpu, 12, 8, 96);
  return {
    cpu: load,
    ram: vary(Math.round(ram * 10), 3, 10, serverInfo.maxRam * 10) / 10,
    tps: (vary(200, 3, 197, 200) - Math.max(0, load - 60)) / 10,
  };
}

/**
 * По таймеру обновляет показатели. Пока сервер выключен, записывает нули,
 * чтобы на графиках был виден простой.
 */
function sampleMetrics() {
  if (serverInfo.status === "Online") {
    Object.assign(serverInfo, simulateMetrics(serverInfo));
    sampleNumber++;
    // Состав игроков может измениться раз в пять замеров работающего сервера.
    if (sampleNumber % 5 === 0) {
      const count = vary(
        serverInfo.players.length,
        1,
        0,
        serverInfo.maxPlayers,
      );
      serverInfo.players = demoPlayers.slice(0, count);
      renderPlayers();
    }
  }
  renderMetrics();
}

/**
 * При смене статуса сбрасывает список игроков и задаёт начальные значения
 * показателей.
 */
function setStatus(status) {
  const metrics = status === "Online" ? demoMetrics : emptyMetrics;
  Object.assign(serverInfo, metrics, { status, players: [] });
  renderServer();
}

if (!isLive) {
  startButton.addEventListener("click", () => setStatus("Online"));
  stopButton.addEventListener("click", () => {
    if (!confirmActions.checked || confirm("Остановить сервер?")) {
      setStatus("Offline");
    }
  });
  restartButton.addEventListener("click", () => {
    if (confirmActions.checked && !confirm("Перезапустить сервер?")) return;
    setStatus("Перезапуск…");
    setTimeout(() => setStatus("Online"), 1500);
  });
}
const sampleInterval = 2000;
let sampleNumber = 0;

/**
 * Создаёт историю от текущего замера в прошлое, чтобы при загрузке графики
 * начинались без скачка.
 */
function seedDemoHistory() {
  const now = Date.now();
  const history = [];
  let previous = serverInfo;
  for (
    let age = sampleInterval;
    age <= charts.maxPeriod;
    age += sampleInterval
  ) {
    const count = vary(previous.players.length, 1, 0, serverInfo.maxPlayers);
    previous = {
      ...simulateMetrics(previous),
      players: demoPlayers.slice(0, count),
    };
    history.push({ time: now - age, metrics: previous });
  }
  // Для отрисовки слева направо первым нужен самый старый замер.
  return history.reverse();
}

if (isLive) {
  startMonitoring();
} else {
  charts.seed(seedDemoHistory());
  renderServer();
  setInterval(sampleMetrics, sampleInterval);
}

const pages = document.querySelectorAll("[data-page]");
const links = document.querySelectorAll("nav a");

/**
 * Открывает раздел по хешу в адресе. Если совпадения нет, выбирает первый
 * пункт меню.
 */
function showPage() {
  const current =
    Array.from(links).find((link) => link.hash === location.hash) ?? links[0];
  for (const page of pages) {
    page.hidden = page.dataset.page !== current.hash.slice(1);
  }
  for (const link of links) {
    if (link === current) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
  document.title = `${current.textContent} — MinePanel`;
}

window.addEventListener("hashchange", showPage);
showPage();
