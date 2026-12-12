const isLive = document.documentElement.dataset.mode === "live";
const pages = document.querySelectorAll("[data-page]");
const links = Array.from(document.querySelectorAll("nav a"));
const search = document.getElementById("search");
const demoPlayers = ["Oakley", "FoxByte", "Luna", "SkyPixel"];
const charts = createCharts();
let currentStatus = null;

/** Форматируем десятичные числа с запятой и сохраняем нулевые значения. */
function format(number) {
  return number == null
    ? "—"
    : number.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

/** Выбор раздела сохраняется в ссылке и в истории браузера. */
function showPage() {
  const active = links.find((link) => link.hash === location.hash) ?? links[0];
  for (const page of pages)
    page.hidden = page.dataset.page !== active.hash.slice(1);
  for (const link of links) {
    if (link === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = active.textContent.trim() + " — MinePanel";
  window.scrollTo(0, 0);
}

/** Ник и текст из журнала всегда добавляем как текст, без разбора HTML. */
function element(tag, className, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

/** На сервере доступны только ники. Выбираем постоянный локальный аватар для каждого. */
function playerRow(name) {
  const hash = Array.from(name).reduce(
    (sum, c) => (sum * 31 + c.codePointAt(0)) % 4,
    0,
  );
  const index = isLive ? hash % 4 : demoPlayers.indexOf(name);
  const li = element("li", "player");
  li.append(
    element("span", "avatar avatar-" + index),
    element("span", "player-name", name),
    element("span", "presence", "В игре"),
  );
  li.title = name;
  return li;
}

/** Сервер иногда показывает только часть ников, поэтому общий онлайн берём отдельно. */
function renderPlayers() {
  const { online, maxPlayers, players = [] } = currentStatus ?? {};
  const query = search.value.trim().toLowerCase();
  const found = players.filter((name) => name.toLowerCase().includes(query));
  const preview = document.getElementById("shortPlayers");
  const full = document.getElementById("playerList");
  const empty =
    online == null
      ? "Нет данных об игроках"
      : online === 0
        ? "Сейчас никого нет в игре"
        : "Сервер не передал ники";
  document.getElementById("onlineCount").textContent =
    "Онлайн · " + format(online) + (maxPlayers ? " из " + maxPlayers : "");
  preview.replaceChildren(...players.slice(0, 4).map(playerRow));
  if (!players.length) preview.append(element("li", "empty", empty));
  full.replaceChildren(...found.map(playerRow));
  let message = "";
  if (!players.length) message = empty;
  else if (!found.length) message = "По этому запросу никого не нашли";
  else if (players.length < online)
    message =
      "Сервер показал ники " + players.length + " из " + online + " игроков";
  document.getElementById("results").textContent = message;
}

/** Один снимок данных для всех разделов, в том числе скрытых. */
function displayStatus(data) {
  currentStatus = data;
  const time = Date.now();
  for (const badge of document.querySelectorAll("[data-status]")) {
    badge.dataset.state = data ? "online" : "offline";
    badge.textContent = data ? "В сети" : "Нет связи";
  }
  for (const version of document.querySelectorAll("[data-version]")) {
    version.textContent = data?.version ? "· " + data.version : "";
  }
  document.getElementById("updated").textContent = new Date(
    time,
  ).toLocaleTimeString("ru-RU");
  renderPlayers();
  charts.record({ ...data, time });
}

window.addEventListener("hashchange", showPage);
search.addEventListener("input", renderPlayers);
showPage();
if (isLive) startMonitoring(displayStatus);
else startDemo(displayStatus, charts);
