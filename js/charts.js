/** Общая история для обзора и графика на странице игроков. */
function createCharts() {
  const controls = document.querySelectorAll("#period button");
  const series = [
    ["online", "Игроки", "users"],
    ["cpu", "Процессор", "cpu"],
    ["ram", "Память", "database"],
    ["responseMs", "Время ответа", "clock"],
  ];
  const cards = [];
  const maxAge =
    Math.max(...Array.from(controls, (btn) => Number(btn.value))) * 1000;
  let period = 60000;
  let samples = [];

  /** У каждого SVG свой градиент, включая дополнительный график онлайна. */
  function createCard(container, [key, title, icon]) {
    const el = document
      .getElementById("metric")
      .content.firstElementChild.cloneNode(true);
    el.dataset.metric = key;
    el.querySelector("h3 span").textContent = title;
    el.querySelector("i").classList.add("i-" + icon);
    const id = "gradient-" + cards.length;
    el.querySelector("linearGradient").id = id;
    el.querySelector(".area").setAttribute("fill", "url(#" + id + ")");
    el.classList.add("no-data");
    container.append(el);
    cards.push(el);
  }

  /** Размер графика отражает разброс значений за выбранный период. */
  function draw(card, points, key) {
    const values = points.map((point) => point[key]);
    const low = Math.min(...values),
      high = Math.max(...values);
    const line = [];
    let lastY;
    for (const point of points) {
      const x = 259 - ((points.at(-1).time - point.time) / period) * 259;
      const y =
        high === low ? 28 : 51 - ((point[key] - low) / (high - low)) * 45;
      if (lastY !== undefined && key === "online") line.push(x + "," + lastY);
      line.push(x + "," + y);
      lastY = y;
    }
    const path = "M" + line.join(" L");
    const firstX = line[0].split(",")[0];
    card.querySelector(".line").setAttribute("d", path);
    card
      .querySelector(".area")
      .setAttribute("d", path + " L259,56 L" + firstX + ",56 Z");
    card.querySelector("circle").setAttribute("cy", lastY);
  }

  /** После пропуска начинаем новую линию. Не подменяем недоступные замеры нулём. */
  function render() {
    const last = samples.at(-1);
    if (!last) return;
    const visible = samples.filter((p) => last.time - p.time <= period);
    for (const card of cards) {
      const key = card.dataset.metric;
      const amount = last[key];
      const units = {
        online: last.maxPlayers ? "/ " + last.maxPlayers : "",
        cpu: "%",
        ram: last.maxRam ? "/ " + format(last.maxRam) + " ГиБ" : "ГиБ",
        responseMs: "мс",
      };
      card.querySelector("strong").textContent = format(amount);
      card.querySelector("p span").textContent =
        amount == null ? "" : units[key];
      card.classList.toggle("no-data", amount == null);
      if (amount == null) continue;
      const gap = visible.findLastIndex((p) => p[key] == null);
      draw(card, visible.slice(gap + 1), key);
    }
  }

  function record(snapshot) {
    samples.push(snapshot);
    samples = samples.filter((p) => snapshot.time - p.time <= maxAge);
    render();
  }
  for (const item of series) createCard(document.querySelector(".cards"), item);
  createCard(document.getElementById("playerChart"), series[0]);
  for (const button of controls) {
    button.addEventListener("click", () => {
      period = Number(button.value) * 1000;
      for (const btn of controls)
        btn.setAttribute("aria-pressed", String(btn === button));
      render();
    });
  }
  return {
    record,
    seed(history) {
      samples = history;
    },
  };
}
