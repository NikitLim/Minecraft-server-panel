const demoMetrics = { cpu: 24, ram: 2, tps: 20 };
const emptyMetrics = { cpu: 0, ram: 0, tps: 0 };
const serverInfo = {
    status: "Online",
    players: ["Alex", "Steve", "Birch", "Pixel", "Redstone", "Moss", "Quartz", "Raven", "Lime", "Ember", "Oak", "Nova"],
    maxPlayers: 20,
    maxRam: 8,
    ...demoMetrics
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

function renderPlayers() {
    const query = search.value.trim().toLowerCase();
    const matches = serverInfo.players.filter(name => name.toLowerCase().includes(query));
    results.textContent = serverInfo.players.length
        ? `Найдено: ${matches.length} из ${serverInfo.players.length}`
        : "Сейчас на сервере нет игроков";
    playerList.replaceChildren(...matches.map(name => {
        const item = document.createElement("li");
        item.textContent = name;
        return item;
    }));
}

function logStatus() {
    const entry = document.createElement("li");
    entry.textContent = `${new Date().toLocaleTimeString("ru-RU")}  ${serverInfo.status}`;
    events.prepend(entry);
}

search.addEventListener("input", renderPlayers);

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

    playerCount.textContent = `${serverInfo.players.length} / ${serverInfo.maxPlayers}`;
    cpuUsage.textContent = `${serverInfo.cpu}%`;
    ramUsage.textContent = `${serverInfo.ram} GB / ${serverInfo.maxRam} GB`;
    tpsValue.textContent = serverInfo.tps.toFixed(1);

    playerProgressBar.style.width = `${serverInfo.players.length / serverInfo.maxPlayers * 100}%`;
    cpuProgressBar.style.width = `${serverInfo.cpu}%`;
    ramProgressBar.style.width = `${serverInfo.ram / serverInfo.maxRam * 100}%`;
    tpsProgressBar.style.width = `${serverInfo.tps / 20 * 100}%`;
}

function setStatus(status) {
    const metrics = status === "Online" ? demoMetrics : emptyMetrics;
    Object.assign(serverInfo, metrics, { status, players: [] });
    renderServer();
}

startButton.addEventListener("click", () => setStatus("Online"));
stopButton.addEventListener("click", () => {
    if (!confirmActions.checked || confirm("Остановить сервер?")) setStatus("Offline");
});
restartButton.addEventListener("click", () => {
    if (confirmActions.checked && !confirm("Перезапустить сервер?")) return;
    setStatus("Перезапуск…");
    setTimeout(() => setStatus("Online"), 1500);
});

renderServer();

const pages = document.querySelectorAll("[data-page]");
const links = document.querySelectorAll("nav a");

function showPage() {
    const current = Array.from(links).find(link => link.hash === location.hash) ?? links[0];
    for (const page of pages) {
        page.hidden = page.dataset.page !== current.hash.slice(1);
    }
    for (const link of links) {
        if (link === current) 
            link.setAttribute("aria-current", "page");
        else 
            link.removeAttribute("aria-current");
    }
    document.title = `${current.textContent} — MinePanel`;
}

window.addEventListener("hashchange", showPage);
showPage();
