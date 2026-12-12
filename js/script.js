const demoMetrics = { cpu: 24, ram: 2, tps: 20 };
const emptyMetrics = { cpu: 0, ram: 0, tps: 0 };
const serverInfo = {
    status: "Online",
    players: 12,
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

function renderServer() {
    const online = serverInfo.status === "Online";
    const offline = serverInfo.status === "Offline";

    serverStatus.textContent = serverInfo.status;
    serverStatus.classList.toggle("main_panel_text_status-active", online);
    serverStatus.classList.toggle("main_panel_text_status-inactive", offline);
    serverStatus.classList.toggle("restarting", !online && !offline);
    startButton.disabled = !offline;
    stopButton.disabled = !online;
    restartButton.disabled = !online;

    playerCount.textContent = `${serverInfo.players} / ${serverInfo.maxPlayers}`;
    cpuUsage.textContent = `${serverInfo.cpu}%`;
    ramUsage.textContent = `${serverInfo.ram} GB / ${serverInfo.maxRam} GB`;
    tpsValue.textContent = serverInfo.tps.toFixed(1);

    playerProgressBar.style.width = `${serverInfo.players / serverInfo.maxPlayers * 100}%`;
    cpuProgressBar.style.width = `${serverInfo.cpu}%`;
    ramProgressBar.style.width = `${serverInfo.ram / serverInfo.maxRam * 100}%`;
    tpsProgressBar.style.width = `${serverInfo.tps / 20 * 100}%`;
}

function setStatus(status) {
    const metrics = status === "Online" ? demoMetrics : emptyMetrics;
    Object.assign(serverInfo, metrics, { status, players: 0 });
    renderServer();
}

startButton.addEventListener("click", () => setStatus("Online"));
stopButton.addEventListener("click", () => setStatus("Offline"));
restartButton.addEventListener("click", () => {
    setStatus("Перезапуск…");
    setTimeout(() => setStatus("Online"), 1500);
});

renderServer();
