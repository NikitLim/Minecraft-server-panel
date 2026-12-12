/** Ждём окончания запроса, чтобы медленный сервер не создавал очередь. */
function startMonitoring(display) {
  async function poll() {
    let status = null;
    try {
      const response = await fetch("/api/status", {
        signal: AbortSignal.timeout(6000),
      });
      if (response.ok) status = await response.json();
    } catch {
      // В случае потери связи оставляем панель открытой и повторяем запрос.
    }
    display(status);
    setTimeout(poll, 5000);
  }
  poll();
}

/** Статическая демоверсия не подключается к API или журналу настоящего сервера. */
function startDemo(display, charts) {
  document.querySelector(".stamp").textContent = "Демо · ";
  document.querySelector(".brand").title = "Демонстрационные данные";
  const status = {
    version: "26.3",
    players: demoPlayers,
    online: 4,
    maxPlayers: 20,
    cpu: 24,
    ram: 4.87,
    maxRam: 7.63,
    responseMs: 17,
  };
  // Начальные точки повторяют форму графиков в макете.
  const [online, cpu, ram, response] = [
    [
      1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 2, 2, 2, 2, 3,
      3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4,
    ],
    [
      16, 15, 19, 13, 16, 15, 19, 27, 25, 24, 16, 17, 14, 15, 21, 19, 26, 32,
      28, 34, 41, 26, 25, 16, 15, 21, 23, 17, 15, 17, 23, 22, 18, 24, 27, 36,
      32, 29, 25, 19, 24,
    ],
    [
      11, 14, 15, 14, 16, 17, 19, 20, 19, 20, 20, 22, 24, 23, 25, 23, 25, 26,
      24, 26, 28, 29, 31, 32, 31, 25, 23, 25, 24, 27, 26, 29, 32, 31, 34, 35,
      34, 38, 37, 35, 36,
    ],
    [
      9, 11, 8, 7, 10, 9, 13, 12, 8, 8, 11, 24, 15, 11, 10, 12, 11, 9, 10, 9,
      13, 11, 14, 11, 16, 27, 17, 10, 9, 8, 14, 11, 10, 8, 10, 12, 9, 11, 9, 10,
      12,
    ],
  ];

  const now = Date.now();
  const history = [];
  for (let i = 0; i < 80; i++) {
    const j = i % 40;
    history.push({
      time: now - (80 - i) * 1500,
      online: online[j],
      cpu: cpu[j],
      ram: 4.87 + (ram[j] - 36) * 0.02,
      responseMs: response[j] + 5,
    });
  }
  charts.seed(history);
  display(status);
  setInterval(() => {
    status.cpu = 15 + Math.round(Math.random() * 22);
    status.ram = 4.8 + Math.random() * 0.16;
    status.responseMs = 13 + Math.round(Math.random() * 8);
    display(status);
  }, 5000);
}
