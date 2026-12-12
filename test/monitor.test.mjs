import test from "node:test";
import assert from "node:assert/strict";
import { parseStatus } from "../server/minecraft.mjs";
import { parseStats } from "../server/stats.mjs";

/** Формирует короткий тестовый пакет с однобайтовыми длинами. */
function packet(players) {
  const json = Buffer.from(
    JSON.stringify({ version: { name: "26.3" }, players }),
  );
  assert.ok(json.length < 126);
  return Buffer.concat([Buffer.of(json.length + 2, 0, json.length), json]);
}

test("Неполный пакет ждёт следующего фрагмента TCP", () => {
  const data = packet({ online: 0, max: 20 });
  for (let end = 0; end < data.length; end++)
    assert.equal(parseStatus(data.subarray(0, end)), null);
  assert.equal(parseStatus(data).online, 0);
});
test("Количество игроков и список ников независимы", () => {
  const status = parseStatus(
    packet({ online: 9, max: 20, sample: [{ name: "Alex" }] }),
  );
  assert.equal(status.online, 9);
  assert.deepEqual(status.players, ["Alex"]);
});
test("Скрытый онлайн отличается от пустого сервера", () => {
  assert.equal(parseStatus(packet(undefined)).online, null);
});
test("Отбрасываем пакеты с некорректной длиной", () => {
  assert.throws(() => parseStatus(Buffer.of(255, 255, 255, 255, 255)));
  assert.throws(() => parseStatus(Buffer.of(3, 0, 9, 0)));
});
test("Первый замер даёт RAM, второй позволяет вычислить долю CPU", () => {
  const initial = parseStats("10 1000000 4 2147483648 8589934592");
  assert.deepEqual(initial.metrics, { ram: 2, maxRam: 8, cpu: null });
  const next = parseStats("15 6000000 4 2147483648 8589934592", initial);
  assert.equal(next.metrics.cpu, 25);
});
test("Пропускаем неполные строки SSH", () => {
  assert.equal(parseStats("15 6000000"), null);
});
