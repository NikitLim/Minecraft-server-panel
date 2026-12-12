/**
 * Создаёт графики с общей историей замеров. В limits заданы верхние границы
 * шкал.
 */
function createCharts(limits) {
  const period = document.getElementById("period");
  const cards = document.querySelectorAll("[data-metric]");
  const maxPeriod = Math.max(
    ...Array.from(period.options, (option) => Number(option.value)),
  );
  let samples = [];

  /**
   * Сохраняет значения на момент замера. Для графика онлайна достаточно числа
   * игроков.
   */
  function snapshot({ players, cpu, ram, tps }, time) {
    return { time, players: players.length, cpu, ram, tps };
  }

  /**
   * Загружает начальную историю от старых замеров к новым. Графики появятся
   * при первом вызове record.
   */
  function seed(history) {
    samples = history.map(({ metrics, time }) => snapshot(metrics, time));
  }

  /**
   * Добавляет замер и обновляет графики. Хранит данные за самый длинный
   * период, чтобы можно было менять масштаб.
   */
  function record(metrics) {
    const time = Date.now();
    samples.push(snapshot(metrics, time));
    samples = samples.filter((sample) => sample.time >= time - maxPeriod);
    draw();
  }

  /**
   * Переводит замеры за выбранный период в координаты SVG. Последний замер
   * находится у правого края.
   */
  function draw() {
    const duration = Number(period.value);
    const start = samples.at(-1).time - duration;
    const visible = samples.filter((sample) => sample.time >= start);

    for (const card of cards) {
      const key = card.dataset.metric;
      const points = visible.map((sample) => {
        // SVG отсчитывает высоту сверху. Оставляем по 5 единиц для краёв линии.
        const x = ((sample.time - start) / duration) * 300;
        const y = 95 - (sample[key] / limits[key]) * 90;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      });
      const line = points.join(" ");
      // Замыкаем область под линией двумя точками на нижней границе графика.
      const firstX = ((visible[0].time - start) / duration) * 300;
      card.querySelector("polyline").setAttribute("points", line);
      card
        .querySelector("polygon")
        .setAttribute("points", `${firstX},95 ${line} 300,95`);
      card.querySelector(".chart-axis span").textContent =
        `−${duration / 1000} с`;
    }
  }

  period.addEventListener("change", draw);
  return { record, seed, maxPeriod };
}
